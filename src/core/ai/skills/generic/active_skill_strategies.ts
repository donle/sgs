import { AiLibrary } from 'core/ai/ai_lib';
import { CardType } from 'core/cards/card';
import { CardMatcher } from 'core/cards/libs/card_matcher';
import { CardColor, CardId, CardSuit } from 'core/cards/libs/card_props';
import { CharacterGender } from 'core/characters/character';
import { Sanguosha } from 'core/game/engine';
import type { Player } from 'core/player/player';
import { PlayerCardsArea } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';
import {
  BuildSkillParamsOptions,
  findSkillParams,
  findSubsetsWithPointSum,
  getCardColor,
  getCardPoint,
  getTargetCandidates,
  SkillParams,
  SkillUseParams,
  sortCardsByValue,
  TargetMode,
} from './ai_helpers';

export interface ActiveSkillAiConfig extends BuildSkillParamsOptions {
  target?: TargetMode;
  use?: (room: Room, ai: Player, skill: ActiveSkill) => boolean;
  customUse?: (room: Room, ai: Player, skill: ActiveSkill) => SkillUseParams | undefined;
}

function getEnemies(room: Room, ai: Player) {
  return AiLibrary.sortEnemiesByRole(room, ai);
}

function getFriends(room: Room, ai: Player) {
  return AiLibrary.sortFriendsFromWeakToStrong(room, ai);
}

function safeCanUse(room: Room, ai: Player, skill: ActiveSkill): boolean {
  try {
    return skill.canUse(room, ai);
  } catch {
    return false;
  }
}

function hasHighPindianCard(ai: Player, threshold = 9): boolean {
  return ai.getCardIds(PlayerCardsArea.HandArea).some(cardId => getCardPoint(cardId) >= threshold);
}

function hasPlayableSlash(room: Room, ai: Player): boolean {
  return AiLibrary.findAvailableCardsToUse(room, ai, new CardMatcher({ generalName: ['slash'] })).length > 0;
}

function pickFirstValidTarget(
  room: Room,
  ai: Player,
  skill: ActiveSkill,
  cards: CardId[],
  candidates: Player[],
  picked: string[] = [],
): Player | undefined {
  for (const candidate of candidates) {
    try {
      if (skill.isAvailableTarget(ai.Id, room, candidate.Id, cards, picked, undefined)) {
        return candidate;
      }
    } catch {
      // ignore malformed candidate checks
    }
  }
  return undefined;
}

function customUseFromParams(params: SkillParams | undefined): SkillUseParams | undefined {
  if (!params) {
    return undefined;
  }
  return {
    cardIds: params.cardIds.length > 0 ? params.cardIds : undefined,
    toIds: params.toIds.length > 0 ? params.toIds : undefined,
  };
}

const preferRedSort = (a: CardId, b: CardId) => {
  const redA = getCardColor(a) === CardColor.Red ? 0 : 1;
  const redB = getCardColor(b) === CardColor.Red ? 0 : 1;
  if (redA !== redB) {
    return redA - redB;
  }
  return AiLibrary.getCardValueofCard(a).value - AiLibrary.getCardValueofCard(b).value;
};

function lowestDropCards(room: Room, ai: Player, count: number, cards = ai.getPlayerCards()): CardId[] {
  return sortCardsByValue(
    cards.filter(card => room.canDropCard(ai.Id, card)),
    room,
  ).slice(0, count);
}

function buildRendeUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
  if (handCards.length === 0) {
    return undefined;
  }
  const canTriggerVirtualBasic = handCards.length >= 2 && (ai.isInjured() || getEnemies(room, ai).length > 0);
  const hasExcessCards = handCards.length > ai.getMaxCardHold(room);
  if (!canTriggerVirtualBasic && !hasExcessCards) {
    return undefined;
  }
  const target = pickFirstValidTarget(room, ai, skill, [], getFriends(room, ai));
  if (!target) {
    return undefined;
  }
  const candidates = sortCardsByValue(handCards, room);
  const count = Math.min(canTriggerVirtualBasic ? 2 : 1, candidates.length);
  const cards = candidates.slice(0, count);
  try {
    if (!skill.cardFilter(room, ai, cards, [target.Id]) || !skill.targetFilter(room, ai, [target.Id], cards)) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return { cardIds: cards, toIds: [target.Id] };
}

function buildFuManUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const slashes = ai
    .getCardIds(PlayerCardsArea.HandArea)
    .filter(cardId => Sanguosha.getCardById(cardId).GeneralName === 'slash');
  if (slashes.length === 0) {
    return undefined;
  }
  const friends = getFriends(room, ai).filter(
    player => !(room.getFlag<string[]>(ai.Id, skill.Name) || []).includes(player.Id),
  );
  const target = pickFirstValidTarget(room, ai, skill, [], friends);
  if (!target) {
    return undefined;
  }
  const card = sortCardsByValue(slashes, room)[0];
  return { cardIds: [card], toIds: [target.Id] };
}

function buildLiJianUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const discardable = ai.getPlayerCards().filter(card => room.canDropCard(ai.Id, card));
  if (discardable.length === 0) {
    return undefined;
  }
  const maleEnemies = getEnemies(room, ai).filter(player => player.Gender === CharacterGender.Male);
  if (maleEnemies.length < 2) {
    return undefined;
  }
  const card = sortCardsByValue(discardable, room)[0];
  const ordered = [...maleEnemies].sort(
    (a, b) => a.getCardIds(PlayerCardsArea.HandArea).length - b.getCardIds(PlayerCardsArea.HandArea).length,
  );
  for (const first of ordered) {
    for (const second of ordered) {
      if (second.Id === first.Id) {
        continue;
      }
      try {
        if (
          skill.isAvailableCard(ai.Id, room, card, [], []) &&
          skill.isAvailableTarget(ai.Id, room, first.Id, [card], []) &&
          skill.isAvailableTarget(ai.Id, room, second.Id, [card], [first.Id]) &&
          skill.targetFilter(room, ai, [first.Id, second.Id], [card]) &&
          skill.cardFilter(room, ai, [card], [first.Id, second.Id])
        ) {
          return { cardIds: [card], toIds: [first.Id, second.Id] };
        }
      } catch {
        // try next target
      }
    }
  }
  return undefined;
}

function buildDiMengUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const friends = getFriends(room, ai);
  const enemies = getEnemies(room, ai);
  const dropCards = sortCardsByValue(
    ai.getPlayerCards().filter(card => room.canDropCard(ai.Id, card)),
    room,
  );
  if (friends.length === 0 || enemies.length === 0 || dropCards.length === 0) {
    return undefined;
  }
  const orderedFriends = [...friends].sort(
    (a, b) => a.getCardIds(PlayerCardsArea.HandArea).length - b.getCardIds(PlayerCardsArea.HandArea).length,
  );
  const orderedEnemies = [...enemies].sort(
    (a, b) => b.getCardIds(PlayerCardsArea.HandArea).length - a.getCardIds(PlayerCardsArea.HandArea).length,
  );

  for (const friend of orderedFriends) {
    for (const enemy of orderedEnemies) {
      const diff = Math.abs(
        friend.getCardIds(PlayerCardsArea.HandArea).length - enemy.getCardIds(PlayerCardsArea.HandArea).length,
      );
      if (diff <= 0 || diff > dropCards.length) {
        continue;
      }
      const cards = dropCards.slice(0, diff);
      try {
        if (
          skill.isAvailableTarget(ai.Id, room, friend.Id, cards, []) &&
          skill.isAvailableTarget(ai.Id, room, enemy.Id, cards, [friend.Id]) &&
          skill.targetFilter(room, ai, [friend.Id, enemy.Id], cards) &&
          skill.cardFilter(room, ai, cards, [friend.Id, enemy.Id])
        ) {
          return { cardIds: cards, toIds: [friend.Id, enemy.Id] };
        }
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function buildMouZhiHengUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  if (!safeCanUse(room, ai, skill)) {
    return undefined;
  }
  const mustKeepCardNames = ['wuzhongshengyou', 'peach', 'guohechaiqiao', 'lebusishu', 'jink'];
  const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
  const allCards = [...handCards, ...ai.getCardIds(PlayerCardsArea.EquipArea)].filter(card =>
    room.canDropCard(ai.Id, card),
  );
  const discard = allCards.filter(card => {
    const cardName = Sanguosha.getCardById(card).GeneralName;
    return !mustKeepCardNames.includes(cardName);
  });
  if (discard.length === 0) {
    return undefined;
  }
  const cards = sortCardsByValue(discard, room);
  try {
    if (!skill.cardFilter(room, ai, cards, []) || !skill.isAvailableCard(ai.Id, room, cards[0], [], [])) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return { cardIds: cards };
}

function buildQujiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  if (ai.LostHp <= 0) {
    return undefined;
  }
  const candidates = getTargetCandidates(room, ai, 'wounded-friend-or-self', skill);
  const cards = [...ai.getPlayerCards().filter(card => room.canDropCard(ai.Id, card))]
    .sort(preferRedSort)
    .slice(0, ai.LostHp);
  if (cards.length === 0 || candidates.length === 0) {
    return undefined;
  }
  const toIds: string[] = [];
  for (const candidate of candidates) {
    try {
      if (skill.isAvailableTarget(ai.Id, room, candidate.Id, cards, toIds)) {
        toIds.push(candidate.Id);
        if (toIds.length >= Math.min(ai.LostHp, candidates.length)) {
          break;
        }
      }
    } catch {
      // continue
    }
  }
  if (toIds.length === 0) {
    return undefined;
  }
  try {
    if (!skill.cardFilter(room, ai, cards, toIds) || !skill.targetFilter(room, ai, toIds, cards)) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return { cardIds: cards, toIds };
}

function buildAnXuUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const friends = getFriends(room, ai);
  const enemies = getEnemies(room, ai);
  if (friends.length === 0 || enemies.length === 0) {
    return undefined;
  }
  const first = [...friends].sort(
    (a, b) => a.getCardIds(PlayerCardsArea.HandArea).length - b.getCardIds(PlayerCardsArea.HandArea).length,
  )[0];
  for (const second of [...enemies].sort((a, b) => b.getPlayerCards().length - a.getPlayerCards().length)) {
    try {
      if (
        skill.isAvailableTarget(ai.Id, room, first.Id, [], []) &&
        skill.isAvailableTarget(ai.Id, room, second.Id, [], [first.Id]) &&
        skill.targetFilter(room, ai, [first.Id, second.Id], [])
      ) {
        return { toIds: [first.Id, second.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildYongJinUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const enemiesWithEquip = getEnemies(room, ai)
    .filter(enemy => enemy.getCardIds(PlayerCardsArea.EquipArea).length > 0)
    .sort((a, b) => b.getCardIds(PlayerCardsArea.EquipArea).length - a.getCardIds(PlayerCardsArea.EquipArea).length);
  const recipients = [ai, ...getFriends(room, ai)];
  for (const from of enemiesWithEquip) {
    for (const to of recipients) {
      if (from.Id === to.Id) {
        continue;
      }
      try {
        if (
          skill.isAvailableTarget(ai.Id, room, from.Id, [], []) &&
          skill.isAvailableTarget(ai.Id, room, to.Id, [], [from.Id]) &&
          skill.targetFilter(room, ai, [from.Id, to.Id], [])
        ) {
          return { toIds: [from.Id, to.Id] };
        }
      } catch {
        // continue
      }
    }
  }
  const ownEquips = ai.getCardIds(PlayerCardsArea.EquipArea);
  if (ownEquips.length > 0) {
    for (const to of getFriends(room, ai)) {
      try {
        if (
          skill.isAvailableTarget(ai.Id, room, ai.Id, [], []) &&
          skill.isAvailableTarget(ai.Id, room, to.Id, [], [ai.Id]) &&
          skill.targetFilter(room, ai, [ai.Id, to.Id], [])
        ) {
          return { toIds: [ai.Id, to.Id] };
        }
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function buildMinsiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const subsets = findSubsetsWithPointSum(room, ai, ai.getPlayerCards(), 13, { prefer: 'most' });
  for (const cardIds of subsets) {
    const cards = cardIds.filter(card => room.canDropCard(ai.Id, card));
    if (cards.length !== cardIds.length) {
      continue;
    }
    try {
      if (skill.cardFilter(room, ai, cards, [])) {
        return { cardIds: cards };
      }
    } catch {
      // try next subset
    }
  }
  return undefined;
}

function buildZiYuanUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const cardsInHand = ai.getCardIds(PlayerCardsArea.HandArea);
  const subsets = findSubsetsWithPointSum(room, ai, cardsInHand, 13, { prefer: 'fewest' });
  const friends = getTargetCandidates(room, ai, 'wounded-friend', skill);
  for (const cardIds of subsets) {
    for (const target of friends) {
      try {
        if (
          skill.cardFilter(room, ai, cardIds, [target.Id]) &&
          skill.isAvailableTarget(ai.Id, room, target.Id, cardIds, []) &&
          skill.targetFilter(room, ai, [target.Id], cardIds)
        ) {
          return { cardIds, toIds: [target.Id] };
        }
      } catch {
        // try next
      }
    }
  }
  return undefined;
}

function buildJieYinUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const targetCandidates = [ai, ...getFriends(room, ai)].filter(
    player => player.Gender === CharacterGender.Male && player.Hp !== ai.Hp,
  );
  const cards = sortCardsByValue(
    [...ai.getCardIds(PlayerCardsArea.HandArea), ...ai.getCardIds(PlayerCardsArea.EquipArea)].filter(cardId => {
      try {
        return skill.isAvailableCard(ai.Id, room, cardId, [], []);
      } catch {
        return false;
      }
    }),
    room,
  );
  for (const card of cards) {
    for (const target of targetCandidates) {
      try {
        if (
          skill.isAvailableTarget(ai.Id, room, target.Id, [card], []) &&
          skill.cardFilter(room, ai, [card], [target.Id]) &&
          skill.targetFilter(room, ai, [target.Id], [card])
        ) {
          return { cardIds: [card], toIds: [target.Id] };
        }
      } catch {
        // try next
      }
    }
  }
  return undefined;
}

function buildQiangXiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const enemies = getEnemies(room, ai);
  if (enemies.length === 0) {
    return undefined;
  }
  const weaponCards = sortCardsByValue(
    ai.getPlayerCards().filter(cardId => {
      try {
        return (
          room.canDropCard(ai.Id, cardId) &&
          Sanguosha.getCardById(cardId).is(CardType.Weapon) &&
          skill.isAvailableCard(ai.Id, room, cardId, [], [])
        );
      } catch {
        return false;
      }
    }),
    room,
  );
  const cards = weaponCards.length > 0 ? [weaponCards[0]] : [];
  if (cards.length === 0 && ai.Hp <= 1) {
    return undefined;
  }
  for (const enemy of enemies) {
    try {
      if (
        skill.isAvailableTarget(ai.Id, room, enemy.Id, cards, []) &&
        skill.cardFilter(room, ai, cards, [enemy.Id]) &&
        skill.targetFilter(room, ai, [enemy.Id], cards)
      ) {
        return { cardIds: cards.length > 0 ? cards : undefined, toIds: [enemy.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildSongCiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const candidates = [
    ...getEnemies(room, ai)
      .filter(enemy => enemy.getCardIds(PlayerCardsArea.HandArea).length > enemy.Hp)
      .sort((a, b) => b.getCardIds(PlayerCardsArea.HandArea).length - a.getCardIds(PlayerCardsArea.HandArea).length),
    ...getFriends(room, ai)
      .filter(friend => friend.getCardIds(PlayerCardsArea.HandArea).length <= friend.Hp)
      .sort((a, b) => a.getCardIds(PlayerCardsArea.HandArea).length - b.getCardIds(PlayerCardsArea.HandArea).length),
  ];
  for (const target of candidates) {
    try {
      if (skill.isAvailableTarget(ai.Id, room, target.Id, [], []) && skill.targetFilter(room, ai, [target.Id], [])) {
        return { toIds: [target.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildPaiYiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const enemies = getEnemies(room, ai);
  const friends = getFriends(room, ai);
  const ordered = [
    ...enemies.filter(
      enemy => enemy.getCardIds(PlayerCardsArea.HandArea).length + 2 > ai.getCardIds(PlayerCardsArea.HandArea).length,
    ),
    ...friends,
  ];
  for (const target of ordered) {
    try {
      if (skill.isAvailableTarget(ai.Id, room, target.Id, [], []) && skill.targetFilter(room, ai, [target.Id], [])) {
        return { toIds: [target.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildJianYuUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const ordered = [ai, ...getFriends(room, ai), ...getEnemies(room, ai)];
  for (const first of ordered) {
    for (const second of ordered) {
      if (first.Id === second.Id) {
        continue;
      }
      try {
        if (
          skill.isAvailableTarget(ai.Id, room, first.Id, [], []) &&
          skill.isAvailableTarget(ai.Id, room, second.Id, [], [first.Id]) &&
          skill.targetFilter(room, ai, [first.Id, second.Id], [])
        ) {
          return { toIds: [first.Id, second.Id] };
        }
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function buildGanLuUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const enemies = getEnemies(room, ai).sort(
    (a, b) => b.getCardIds(PlayerCardsArea.EquipArea).length - a.getCardIds(PlayerCardsArea.EquipArea).length,
  );
  if (ai.getCardIds(PlayerCardsArea.EquipArea).length === 0) {
    for (const enemy of enemies) {
      if (enemy.getCardIds(PlayerCardsArea.EquipArea).length === 0) {
        continue;
      }
      try {
        if (
          skill.isAvailableTarget(ai.Id, room, ai.Id, [], []) &&
          skill.isAvailableTarget(ai.Id, room, enemy.Id, [], [ai.Id]) &&
          skill.targetFilter(room, ai, [ai.Id, enemy.Id], [])
        ) {
          return { toIds: [ai.Id, enemy.Id] };
        }
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function buildMingJianUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
  if (handCards.length > 2) {
    return undefined;
  }
  for (const friend of getFriends(room, ai)) {
    try {
      if (
        skill.cardFilter(room, ai, handCards, [friend.Id]) &&
        skill.isAvailableTarget(ai.Id, room, friend.Id, handCards, []) &&
        skill.targetFilter(room, ai, [friend.Id], handCards)
      ) {
        return { cardIds: handCards.length > 0 ? handCards : undefined, toIds: [friend.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildZhiJianUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const equipCards = ai
    .getPlayerCards()
    .filter(card => Sanguosha.getCardById(card).is(CardType.Equip))
    .filter(card => room.canDropCard(ai.Id, card));
  if (equipCards.length === 0) {
    return undefined;
  }
  for (const card of sortCardsByValue(equipCards, room)) {
    for (const friend of getFriends(room, ai)) {
      try {
        if (
          skill.isAvailableCard(ai.Id, room, card, [], []) &&
          skill.isAvailableTarget(ai.Id, room, friend.Id, [card], []) &&
          skill.cardFilter(room, ai, [card], [friend.Id]) &&
          skill.targetFilter(room, ai, [friend.Id], [card])
        ) {
          return { cardIds: [card], toIds: [friend.Id] };
        }
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function buildMouKeJiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  if (!safeCanUse(room, ai, skill)) {
    return undefined;
  }
  const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
  if (handCards.length > 0) {
    const cards = lowestDropCards(room, ai, 1, handCards);
    if (cards.length === 1) {
      return { cardIds: cards };
    }
  }
  if (ai.Hp > 1) {
    return {};
  }
  return undefined;
}

function buildXueHenUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const redCards = ai
    .getPlayerCards()
    .filter(cardId => room.canDropCard(ai.Id, cardId) && Sanguosha.getCardById(cardId).isRed());
  if (redCards.length === 0) {
    return undefined;
  }
  const cards = [sortCardsByValue(redCards, room)[0]];
  const maxTargets = Math.max(ai.LostHp, 1);
  const enemies = getEnemies(room, ai);
  const picked: string[] = [];
  for (const enemy of enemies) {
    if (picked.length >= maxTargets) {
      break;
    }
    try {
      if (skill.isAvailableTarget(ai.Id, room, enemy.Id, cards, picked)) {
        picked.push(enemy.Id);
      }
    } catch {
      // continue
    }
  }
  if (picked.length === 0) {
    return undefined;
  }
  try {
    if (!skill.targetFilter(room, ai, picked, cards) || !skill.cardFilter(room, ai, cards, picked)) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return { cardIds: cards, toIds: picked };
}

function buildZengDaoUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const equipCards = ai.getCardIds(PlayerCardsArea.EquipArea).filter(cardId => {
    try {
      return skill.isAvailableCard(ai.Id, room, cardId, [], []);
    } catch {
      return false;
    }
  });
  if (equipCards.length === 0) {
    return undefined;
  }
  const card = sortCardsByValue(equipCards, room)[0];
  for (const friend of getFriends(room, ai)) {
    try {
      if (
        skill.isAvailableTarget(ai.Id, room, friend.Id, [card], []) &&
        skill.targetFilter(room, ai, [friend.Id], [card]) &&
        skill.cardFilter(room, ai, [card], [friend.Id])
      ) {
        return { cardIds: [card], toIds: [friend.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildKuangBiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  for (const friend of getFriends(room, ai).filter(friend => friend.getPlayerCards().length > 0)) {
    try {
      if (skill.isAvailableTarget(ai.Id, room, friend.Id, [], []) && skill.targetFilter(room, ai, [friend.Id], [])) {
        return { toIds: [friend.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildHongYiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  for (const enemy of getEnemies(room, ai)) {
    try {
      if (skill.isAvailableTarget(ai.Id, room, enemy.Id, [], []) && skill.targetFilter(room, ai, [enemy.Id], [])) {
        return { toIds: [enemy.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildPoXiangUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  if (ai.Hp <= 1) {
    return undefined;
  }
  const cards = lowestDropCards(room, ai, 1, ai.getCardIds(PlayerCardsArea.HandArea));
  if (cards.length === 0) {
    return undefined;
  }
  const target = pickFirstValidTarget(room, ai, skill, cards, getFriends(room, ai));
  if (!target) {
    return undefined;
  }
  try {
    if (!skill.cardFilter(room, ai, cards, [target.Id]) || !skill.targetFilter(room, ai, [target.Id], cards)) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return { cardIds: cards, toIds: [target.Id] };
}

function buildWuYuanUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const slashes = ai
    .getCardIds(PlayerCardsArea.HandArea)
    .filter(cardId => Sanguosha.getCardById(cardId).GeneralName === 'slash');
  if (slashes.length === 0) {
    return undefined;
  }
  const card = sortCardsByValue(slashes, room)[0];
  const target = pickFirstValidTarget(room, ai, skill, [card], getFriends(room, ai));
  if (!target) {
    return undefined;
  }
  try {
    if (!skill.cardFilter(room, ai, [card], [target.Id]) || !skill.targetFilter(room, ai, [target.Id], [card])) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return { cardIds: [card], toIds: [target.Id] };
}

function buildMouLiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const cards = lowestDropCards(room, ai, 1, ai.getCardIds(PlayerCardsArea.HandArea));
  if (cards.length === 0) {
    return undefined;
  }
  const target = pickFirstValidTarget(room, ai, skill, cards, getFriends(room, ai));
  if (!target) {
    return undefined;
  }
  try {
    if (!skill.cardFilter(room, ai, cards, [target.Id]) || !skill.targetFilter(room, ai, [target.Id], cards)) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return { cardIds: cards, toIds: [target.Id] };
}

function buildShamengUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
  const black = sortCardsByValue(
    handCards.filter(card => getCardColor(card) === CardColor.Black),
    room,
  );
  const red = sortCardsByValue(
    handCards.filter(card => getCardColor(card) === CardColor.Red),
    room,
  );
  const cards = black.length >= 2 ? black.slice(0, 2) : red.length >= 2 ? red.slice(0, 2) : [];
  if (cards.length < 2) {
    return undefined;
  }
  for (const target of getFriends(room, ai)) {
    try {
      if (
        skill.isAvailableTarget(ai.Id, room, target.Id, cards, []) &&
        skill.cardFilter(room, ai, cards, [target.Id]) &&
        skill.targetFilter(room, ai, [target.Id], cards)
      ) {
        return { cardIds: cards, toIds: [target.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildChaoFengUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const cards = lowestDropCards(room, ai, 1);
  if (cards.length === 0) {
    return undefined;
  }
  if (Sanguosha.getCardById(cards[0]).GeneralName === 'peach' && ai.Hp < ai.MaxHp) {
    return undefined;
  }
  return { cardIds: cards };
}

function buildMingCeUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const cards = ai
    .getPlayerCards()
    .filter(card => room.canDropCard(ai.Id, card))
    .filter(card => {
      const cardInfo = Sanguosha.getCardById(card);
      return cardInfo.GeneralName === 'slash' || cardInfo.is(CardType.Equip);
    });
  for (const card of sortCardsByValue(cards, room)) {
    for (const friend of getFriends(room, ai)) {
      try {
        if (
          skill.isAvailableCard(ai.Id, room, card, [], []) &&
          skill.isAvailableTarget(ai.Id, room, friend.Id, [card], []) &&
          skill.cardFilter(room, ai, [card], [friend.Id]) &&
          skill.targetFilter(room, ai, [friend.Id], [card])
        ) {
          return { cardIds: [card], toIds: [friend.Id] };
        }
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function buildXianZhouUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  if (ai.getCardIds(PlayerCardsArea.EquipArea).length === 0) {
    return undefined;
  }
  for (const friend of getFriends(room, ai)) {
    try {
      if (skill.isAvailableTarget(ai.Id, room, friend.Id, [], []) && skill.targetFilter(room, ai, [friend.Id], [])) {
        return { toIds: [friend.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildJianZhanUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  for (const enemy of getEnemies(room, ai)) {
    try {
      if (skill.isAvailableTarget(ai.Id, room, enemy.Id, [], []) && skill.targetFilter(room, ai, [enemy.Id], [])) {
        return { toIds: [enemy.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildMieJiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const cards = ai.getCardIds(PlayerCardsArea.HandArea).filter(cardId => {
    const cardInfo = Sanguosha.getCardById(cardId);
    return cardInfo.isBlack() && cardInfo.is(CardType.Trick);
  });
  for (const card of sortCardsByValue(cards, room)) {
    for (const enemy of getEnemies(room, ai)) {
      try {
        if (
          skill.isAvailableCard(ai.Id, room, card, [], []) &&
          skill.isAvailableTarget(ai.Id, room, enemy.Id, [card], []) &&
          skill.cardFilter(room, ai, [card], [enemy.Id]) &&
          skill.targetFilter(room, ai, [enemy.Id], [card])
        ) {
          return { cardIds: [card], toIds: [enemy.Id] };
        }
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function buildGuoSeUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const diamonds = ai
    .getPlayerCards()
    .filter(cardId => room.canDropCard(ai.Id, cardId) && Sanguosha.getCardById(cardId).Suit === CardSuit.Diamond);
  for (const card of sortCardsByValue(diamonds, room)) {
    for (const enemy of getEnemies(room, ai)) {
      try {
        if (
          skill.isAvailableCard(ai.Id, room, card, [], []) &&
          skill.isAvailableTarget(ai.Id, room, enemy.Id, [card], []) &&
          skill.cardFilter(room, ai, [card], [enemy.Id]) &&
          skill.targetFilter(room, ai, [enemy.Id], [card])
        ) {
          return { cardIds: [card], toIds: [enemy.Id] };
        }
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function buildJueSiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const slashes = ai
    .getPlayerCards()
    .filter(cardId => room.canDropCard(ai.Id, cardId) && Sanguosha.getCardById(cardId).GeneralName === 'slash');
  for (const card of sortCardsByValue(slashes, room)) {
    for (const enemy of getEnemies(room, ai)) {
      try {
        if (
          skill.isAvailableCard(ai.Id, room, card, [], []) &&
          skill.isAvailableTarget(ai.Id, room, enemy.Id, [card], []) &&
          skill.cardFilter(room, ai, [card], [enemy.Id]) &&
          skill.targetFilter(room, ai, [enemy.Id], [card])
        ) {
          return { cardIds: [card], toIds: [enemy.Id] };
        }
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function buildQimouUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  if (!safeCanUse(room, ai, skill) || ai.Hp <= 1) {
    return undefined;
  }
  return {};
}

function buildJisheUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  if (!safeCanUse(room, ai, skill)) {
    return undefined;
  }
  const handCount = ai.getCardIds(PlayerCardsArea.HandArea).length;
  const maxHold = ai.getMaxCardHold(room);
  return handCount <= maxHold - 2 ? {} : undefined;
}

function buildShenXingUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  if (!safeCanUse(room, ai, skill) || ai.hasUsedSkillTimes(skill.Name) !== 0) {
    return undefined;
  }
  return {};
}

function buildTunJunUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  for (const target of [ai, ...getFriends(room, ai)]) {
    try {
      if (
        target.getEmptyEquipSections().length > 0 &&
        skill.isAvailableTarget(ai.Id, room, target.Id, [], []) &&
        skill.targetFilter(room, ai, [target.Id], [])
      ) {
        return { toIds: [target.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildDuojiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const cards = lowestDropCards(room, ai, 1);
  if (cards.length === 0) {
    return undefined;
  }
  const friends = getFriends(room, ai).filter(friend => friend.getCardIds(PlayerCardsArea.EquipArea).length > 0);
  for (const target of friends) {
    try {
      if (
        skill.isAvailableCard(ai.Id, room, cards[0], [], []) &&
        skill.isAvailableTarget(ai.Id, room, target.Id, cards, []) &&
        skill.cardFilter(room, ai, cards, [target.Id]) &&
        skill.targetFilter(room, ai, [target.Id], cards)
      ) {
        return { cardIds: cards, toIds: [target.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildWuQianUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  for (const enemy of getEnemies(room, ai)) {
    try {
      if (skill.isAvailableTarget(ai.Id, room, enemy.Id, [], []) && skill.targetFilter(room, ai, [enemy.Id], [])) {
        return { toIds: [enemy.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildJingLveUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  for (const enemy of getEnemies(room, ai)) {
    try {
      if (skill.isAvailableTarget(ai.Id, room, enemy.Id, [], []) && skill.targetFilter(room, ai, [enemy.Id], [])) {
        return { toIds: [enemy.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildQingCeUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const outsideCards = Object.values(ai.getOutsideAreaCards()).reduce<CardId[]>(
    (all, cards) => all.concat((cards as CardId[]).filter(card => skill.isAvailableCard(ai.Id, room, card, [], []))),
    [],
  );
  if (outsideCards.length === 0) {
    return undefined;
  }
  for (const outsideCard of outsideCards) {
    const handCards = sortCardsByValue(ai.getCardIds(PlayerCardsArea.HandArea), room);
    for (const handCard of handCards) {
      try {
        if (
          !skill.isAvailableCard(ai.Id, room, handCard, [outsideCard], []) ||
          !skill.cardFilter(room, ai, [outsideCard, handCard], [])
        ) {
          continue;
        }
        for (const enemy of getEnemies(room, ai)) {
          if (
            skill.isAvailableTarget(ai.Id, room, enemy.Id, [outsideCard, handCard], []) &&
            skill.targetFilter(room, ai, [enemy.Id], [outsideCard, handCard]) &&
            skill.cardFilter(room, ai, [outsideCard, handCard], [enemy.Id])
          ) {
            return { cardIds: [outsideCard, handCard], toIds: [enemy.Id] };
          }
        }
      } catch {
        // continue
      }
    }
  }
  return undefined;
}

function buildZhouFuUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const cards = lowestDropCards(room, ai, 1, ai.getCardIds(PlayerCardsArea.HandArea));
  if (cards.length === 0) {
    return undefined;
  }
  for (const enemy of getEnemies(room, ai)) {
    try {
      if (
        skill.isAvailableCard(ai.Id, room, cards[0], [], []) &&
        skill.isAvailableTarget(ai.Id, room, enemy.Id, cards, []) &&
        skill.cardFilter(room, ai, cards, [enemy.Id]) &&
        skill.targetFilter(room, ai, [enemy.Id], cards)
      ) {
        return { cardIds: cards, toIds: [enemy.Id] };
      }
    } catch {
      // continue
    }
  }
  return undefined;
}

function buildZhanYiUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  if (ai.Hp <= 1) {
    return undefined;
  }
  const dropable = ai.getPlayerCards().filter(card => room.canDropCard(ai.Id, card));
  if (dropable.length === 0) {
    return undefined;
  }
  const tricks: CardId[] = [];
  const basics: CardId[] = [];
  const others: CardId[] = [];
  for (const cardId of dropable) {
    const card = Sanguosha.getCardById(cardId);
    if (card.BaseType === CardType.Trick) {
      tricks.push(cardId);
    } else if (card.BaseType === CardType.Basic) {
      basics.push(cardId);
    } else {
      others.push(cardId);
    }
  }
  const ordered = [
    ...sortCardsByValue(tricks, room),
    ...sortCardsByValue(
      basics.filter(cardId => {
        const name = Sanguosha.getCardById(cardId).GeneralName;
        return name !== 'peach' && name !== 'jink';
      }),
      room,
    ),
    ...sortCardsByValue(others, room),
    ...sortCardsByValue(basics, room),
  ];
  for (const cardId of ordered) {
    try {
      if (skill.isAvailableCard(ai.Id, room, cardId, [], []) && skill.cardFilter(room, ai, [cardId], [])) {
        return { cardIds: [cardId] };
      }
    } catch {
      // try next card
    }
  }
  return undefined;
}

function getSwitchTargetCandidates(room: Room, ai: Player, skill: ActiveSkill): Player[] {
  let isYang = false;
  try {
    isYang = ai.getSwitchSkillState(skill.Name, true) === 0;
  } catch {
    isYang = false;
  }
  return isYang ? getFriends(room, ai) : getEnemies(room, ai);
}

function getEnemyJinkCount(enemy: Player): number {
  return enemy.getCardIds(PlayerCardsArea.HandArea).filter(cardId => {
    try {
      return Sanguosha.getCardById(cardId).GeneralName === 'jink';
    } catch {
      return false;
    }
  }).length;
}

function buildCuiJianTargets(room: Room, ai: Player, allowNonJink: boolean): Player[] {
  const enemiesWithHand = getEnemies(room, ai).filter(enemy => getHandCount(enemy) > 0);
  const withJink = enemiesWithHand
    .filter(enemy => getEnemyJinkCount(enemy) > 0)
    .sort(
      (a, b) =>
        getEnemyJinkCount(b) - getEnemyJinkCount(a) ||
        b.getCardIds(PlayerCardsArea.EquipArea).length - a.getCardIds(PlayerCardsArea.EquipArea).length,
    );
  if (!allowNonJink) {
    return withJink;
  }
  const withoutJink = enemiesWithHand
    .filter(enemy => getEnemyJinkCount(enemy) === 0)
    .sort((a, b) => getHandCount(b) - getHandCount(a));
  return [...withJink, ...withoutJink];
}

function getHandCount(player: Player): number {
  return player.getCardIds(PlayerCardsArea.HandArea).length;
}

const activeSkillAiConfigs: Record<string, ActiveSkillAiConfig> = {
  // Support / friendly target skills
  boming: { target: 'friend' },
  tunjun: { target: 'friend-or-self', customUse: buildTunJunUse },
  poxiang: { customUse: buildPoXiangUse },
  wuyuan: { customUse: buildWuYuanUse },
  mouli: { customUse: buildMouLiUse },
  fuman: { customUse: buildFuManUse },
  shameng: { customUse: buildShamengUse },
  zhi_qiai: { target: 'friend', maxTargets: 1, maxCards: 1 },
  mingce: { customUse: buildMingCeUse },
  xianzhou: { customUse: buildXianZhouUse },
  anguo: { target: 'friend' },
  mingjian: { customUse: buildMingJianUse },
  kuangbi: { customUse: buildKuangBiUse },
  zengdao: { customUse: buildZengDaoUse },
  rende: { customUse: buildRendeUse },
  qingnang: { target: 'wounded-friend-or-self', maxCards: 1, cardSort: preferRedSort },
  jieyin: { customUse: buildJieYinUse },
  jianyu: { customUse: buildJianYuUse },
  ziyuan: { customUse: buildZiYuanUse },
  quji: { customUse: buildQujiUse },
  hongyi: { customUse: buildHongYiUse },
  jiefan: { target: 'friend-or-self', maxTargets: 1 },
  ganlu: { customUse: buildGanLuUse },
  jieming: { target: 'friend-or-self', maxTargets: 1 },
  lianying: { target: 'friend-or-self', minTargets: 1, maxTargets: 5 },
  hongyuan: { target: 'friend', minTargets: 1, maxTargets: 2 },
  lizhan: { target: 'wounded-friend-or-self', minTargets: 1, maxTargets: 5 },
  xiangshu: { target: 'wounded-friend', maxTargets: 1 },
  xuewei: { target: 'friend', maxTargets: 1 },
  baoshu: { target: 'friend', minTargets: 1, maxTargets: 4 },
  xingxue: { target: 'friend-or-self', minTargets: 1, maxTargets: 5 },
  zhongzuo: { target: 'friend-or-self', maxTargets: 1 },
  huituo: { target: 'friend', maxTargets: 1 },
  zhiyan: { target: 'friend-or-self', maxTargets: 1 },
  wanwei: { target: 'friend', maxTargets: 1, ignoreCards: true, use: () => false },

  // Offensive / control skills
  minsi: { customUse: buildMinsiUse },
  xuezhao: { target: 'enemy', minTargets: 1, maxTargets: 2 },
  boyan: { target: 'enemy', maxTargets: 1 },
  chaofeng: { customUse: buildChaoFengUse },
  cuirui: { target: 'enemy', minTargets: 1, maxTargets: 5 },
  fenglve: { target: 'enemy', maxTargets: 1, use: (room, ai) => hasHighPindianCard(ai, 8) },
  kuangfu: { target: 'enemy', maxTargets: 1 },
  liushi: { target: 'enemy', maxTargets: 1 },
  lveming: { target: 'enemy', maxTargets: 1 },
  songshu: { target: 'enemy', maxTargets: 1, use: (room, ai) => hasHighPindianCard(ai, 10) },
  tanbei: { target: 'enemy', maxTargets: 1 },
  weimeng: { target: 'enemy', maxTargets: 1 },
  yijiao: { target: 'enemy', maxTargets: 1 },
  qiangxi: { customUse: buildQiangXiUse },
  quhu: { target: 'enemy', maxTargets: 1, use: (room, ai) => hasHighPindianCard(ai, 8) },
  tianyi: {
    target: 'enemy',
    maxTargets: 1,
    use: (room, ai) => hasHighPindianCard(ai, 8) && hasPlayableSlash(room, ai),
  },
  dimeng: { customUse: buildDiMengUse },
  luanwu: {
    use: (room, ai) => {
      const enemies = getEnemies(room, ai);
      const friends = getFriends(room, ai);
      return enemies.length >= 2 && (enemies.length > friends.length || enemies.some(e => e.Hp <= 1));
    },
  },
  jilve: { target: 'self', ignoreCards: true },
  poxi: {
    target: 'enemy',
    maxTargets: 1,
    use: (room, ai) => {
      const suits = new Set(
        ai.getCardIds(PlayerCardsArea.HandArea).map(cardId => {
          try {
            return Sanguosha.getCardById(cardId).Suit;
          } catch {
            return -1;
          }
        }),
      );
      return suits.size >= 4 || (ai.isInjured() && suits.size >= 3);
    },
  },
  shenfen: { target: 'self', ignoreCards: true },
  wuqian: { customUse: buildWuQianUse },
  yeyan: { target: 'enemy', minTargets: 1, maxTargets: 3, maxCards: 0 },
  yingba: { target: 'enemy', maxTargets: 1 },
  zhanhuo: { target: 'enemy', minTargets: 1, maxTargets: 5 },
  bazhan: {
    target: (room, ai, skill) => getSwitchTargetCandidates(room, ai, skill as ActiveSkill),
    maxCards: 2,
  },
  daoshu: { target: 'enemy', maxTargets: 1 },
  liji: { target: 'enemy', maxTargets: 1, maxCards: 1 },
  songci: { customUse: buildSongCiUse },
  xionghuo: { target: 'enemy', maxTargets: 1 },
  zhafu: { target: 'enemy', maxTargets: 1 },
  zunwei: { target: 'enemy', maxTargets: 1 },
  baiyi: { target: 'enemy', minTargets: 2, maxTargets: 2, use: (room, ai) => ai.isInjured() },
  mobile_yizheng: {
    target: 'enemy',
    maxTargets: 1,
    use: (room, ai) => hasHighPindianCard(ai, 8),
  },
  zhanyi: { target: 'self', maxCards: 1, customUse: buildZhanYiUse },
  zhaoxin: {
    target: 'self',
    maxCards: 3,
    use: (room, ai) =>
      ai.getCardIds(PlayerCardsArea.HandArea).length + ai.getCardIds(PlayerCardsArea.EquipArea).length > 0,
  },
  chenglve: { target: 'self' },
  feijun: { target: 'self', maxCards: 1 },
  shenshi: { target: 'enemy', maxTargets: 1, maxCards: 1 },
  zhenliang: { target: 'enemy', maxTargets: 1, maxCards: 1 },
  chuhai: { target: 'enemy', maxTargets: 1, maxCards: 1 },
  cunsi: { target: 'friend', maxTargets: 1 },
  xin_yinju: { target: 'enemy', maxTargets: 1 },
  fenxun: { target: 'enemy', maxTargets: 1, use: (room, ai) => hasPlayableSlash(room, ai) },
  juesi: { customUse: buildJueSiUse },
  lihun: {
    target: (room, ai) =>
      getEnemies(room, ai)
        .filter(enemy => enemy.Gender === CharacterGender.Male)
        .sort((a, b) => b.getCardIds(PlayerCardsArea.HandArea).length - a.getCardIds(PlayerCardsArea.HandArea).length),
    maxTargets: 1,
    maxCards: 1,
    use: (room, ai) => ai.getPlayerCards().length > 0,
  },
  mizhao: {
    target: 'friend',
    maxTargets: 1,
    use: (room, ai) => ai.getCardIds(PlayerCardsArea.HandArea).length > 0,
  },
  shoufu: { target: 'self', ignoreCards: true },
  tiansuan: { target: 'self', ignoreCards: true },
  weikui: { target: 'low-hp-enemy', maxTargets: 1, use: (room, ai) => ai.Hp > 1 },
  xuehen: { customUse: buildXueHenUse },
  zhoufu: { customUse: buildZhouFuUse },
  guolun: { target: 'enemy', maxTargets: 1 },
  kannan: { target: 'enemy', maxTargets: 1, use: (room, ai) => hasHighPindianCard(ai, 9) },
  limu: {
    target: 'self',
    maxCards: 1,
    use: (room, ai) => ai.isInjured() && ai.getPlayerCards().length > 0,
  },
  fanjian: { target: 'enemy', maxTargets: 1, maxCards: 1 },
  gongxin: { target: 'enemy', maxTargets: 1, ignoreCards: true },
  guose: { customUse: buildGuoSeUse },
  jianyan: { target: 'self', ignoreCards: true },
  jijie: { target: 'self', ignoreCards: true },
  kurou: { target: 'self', ignoreTargets: true, maxCards: 1, use: () => false },
  lijian: { customUse: buildLiJianUse },
  yijue: { target: 'enemy', maxTargets: 1, maxCards: 1 },
  mou_keji: { target: 'self', customUse: buildMouKeJiUse },
  mou_zhiheng: { target: 'self', customUse: buildMouZhiHengUse },
  yangwei: { target: 'self', ignoreCards: true },
  huairou: {
    target: 'self',
    ignoreTargets: true,
    maxCards: 1,
    cardFilter: (cardId, room, ai) => ai.getCardIds(PlayerCardsArea.HandArea).includes(cardId),
  },
  jueyan: { target: 'self', ignoreCards: true },
  qingce: { customUse: buildQingCeUse },
  xiongluan: { target: 'enemy', maxTargets: 1, ignoreCards: true },
  qimou: { target: 'self', customUse: buildQimouUse },
  duoji: { customUse: buildDuojiUse },
  jianzhan: { customUse: buildJianZhanUse },
  mieji: { customUse: buildMieJiUse },
  sanyao: { target: 'enemy', minTargets: 1, maxTargets: 1, maxCards: 1 },
  xianzhen: { target: 'enemy', maxTargets: 1, use: (room, ai) => hasHighPindianCard(ai, 8) },
  yongjin: { customUse: buildYongJinUse },
  anxu: { customUse: buildAnXuUse },
  gongqi: { target: 'self', maxCards: 1 },
  paiyi: { customUse: buildPaiYiUse },
  fencheng: {
    use: (room, ai) => {
      const enemies = getEnemies(room, ai);
      const friends = getFriends(room, ai);
      return enemies.length > 0 && (enemies.length >= friends.length || enemies.some(e => e.Hp <= 2));
    },
  },
  junxing: { target: 'enemy', maxTargets: 1, maxCards: 1 },
  qiaoshuo: { target: 'enemy', maxTargets: 1, use: (room, ai) => hasHighPindianCard(ai, 10) },
  pindi: { target: 'enemy', maxTargets: 1, maxCards: 1 },
  shenxing: { target: 'self', customUse: buildShenXingUse },
  huaiyi: { target: 'self', ignoreCards: true },
  wurong: { target: 'enemy', maxTargets: 1, maxCards: 1 },
  yanyu: { target: 'self', maxCards: 1 },
  yanzhu: { target: 'low-hp-enemy', maxTargets: 1 },
  yanzhu_ex: { target: 'low-hp-enemy', maxTargets: 1 },
  duliang: { target: 'enemy', maxTargets: 1, ignoreCards: true },
  jishe: { target: 'self', customUse: buildJisheUse },
  jiyu: { target: 'enemy', maxTargets: 1, ignoreCards: true },
  wengua: { target: 'self', maxCards: 1 },
  cuijian: {
    target: (room, ai) => buildCuiJianTargets(room, ai, false),
    maxTargets: 1,
    ignoreCards: true,
  },
  cuijian_I: {
    target: (room, ai) => buildCuiJianTargets(room, ai, true),
    maxTargets: 1,
    ignoreCards: true,
  },
  cuijian_II: {
    target: (room, ai) => buildCuiJianTargets(room, ai, false),
    maxTargets: 1,
    ignoreCards: true,
  },
  cuijian_EX: {
    target: (room, ai) => buildCuiJianTargets(room, ai, true),
    maxTargets: 1,
    ignoreCards: true,
  },
  duanfa: { target: 'self', maxCards: 3 },
  god_huishi: { target: 'self', ignoreCards: true },
  god_huishi_sec: { target: 'friend-or-self', maxTargets: 1 },
  jiezhen: { target: 'enemy', maxTargets: 1, ignoreCards: true },
  pingjian: { target: 'self', ignoreCards: true },
  pingxiang: { target: 'self', ignoreCards: true },
  zhijian: { customUse: buildZhiJianUse },
  jinglve: { customUse: buildJingLveUse },
} as Record<string, ActiveSkillAiConfig>;

export function getActiveSkillAiConfig(skillName: string): ActiveSkillAiConfig {
  return activeSkillAiConfigs[skillName] || { target: 'enemy', maxCards: 3 };
}

export function buildGenericActiveSkillUse(room: Room, ai: Player, skill: ActiveSkill): SkillUseParams | undefined {
  const config = getActiveSkillAiConfig(skill.Name);
  if (!safeCanUse(room, ai, skill)) {
    return undefined;
  }
  if (config.use && !config.use(room, ai, skill)) {
    return undefined;
  }
  if (config.customUse) {
    return config.customUse(room, ai, skill);
  }
  const params = findSkillParams(room, ai, skill, {
    ...config,
    targetMode: config.target,
  });
  return customUseFromParams(params);
}
