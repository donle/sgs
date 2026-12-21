import { AiLibrary } from 'core/ai/ai_lib';
import { CardType } from 'core/cards/card';
import { CardId } from 'core/cards/libs/card_props';
import { GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import { EventPacker } from 'core/event/event_packer';
import { Sanguosha } from 'core/game/engine';
import { PlayerPhase } from 'core/game/stage_processor';
import type { Player } from 'core/player/player';
import { PlayerCardsArea, PlayerRole } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import { JudgeMatcher, JudgeMatcherEnum } from 'core/shares/libs/judge_matchers';
import type { TriggerSkill } from 'core/skills/skill';
import {
  BuildSkillParamsOptions,
  findSkillParams,
  findSubsetsWithPointSum,
  getCardPoint,
  getNumberOfTargets,
  isDefensiveCard,
  SkillParams,
  sortCardsByValue,
  TargetMode,
} from './ai_helpers';

export interface TriggerSkillAiConfig extends BuildSkillParamsOptions {
  target?: TargetMode;
  invoke?:
    | boolean
    | ((room: Room, ai: Player, skill: TriggerSkill, onEvent?: ServerEventFinder<GameEventIdentifiers>) => boolean);
  customBuild?: (
    room: Room,
    ai: Player,
    skill: TriggerSkill,
    onEvent?: ServerEventFinder<GameEventIdentifiers>,
  ) => SkillParams | undefined;
  withParams?: boolean;
}

export interface GenericTriggerSkillResponse {
  fromId: string;
  invoke?: string;
  cardIds?: CardId[];
  toIds?: string[];
}

function getEnemies(room: Room, ai: Player) {
  return AiLibrary.sortEnemiesByRole(room, ai);
}

function getFriends(room: Room, ai: Player) {
  return AiLibrary.sortFriendsFromWeakToStrong(room, ai);
}

function isFriendlyEventTarget(room: Room, ai: Player, onEvent?: ServerEventFinder<GameEventIdentifiers>): boolean {
  if (!onEvent) {
    return false;
  }
  const content = onEvent as any;
  const targetId = content.toId || content.playerId || content.dying;
  if (!targetId || targetId === ai.Id) {
    return true;
  }
  try {
    return AiLibrary.areTheyFriendly(ai, room.getPlayerById(targetId), room.Info.gameMode);
  } catch {
    return false;
  }
}

function getDamageSourceId(onEvent?: ServerEventFinder<GameEventIdentifiers>): string | undefined {
  if (!onEvent) {
    return undefined;
  }
  const content = onEvent as any;
  return content.fromId;
}

function getDamagedPlayerId(onEvent?: ServerEventFinder<GameEventIdentifiers>): string | undefined {
  if (!onEvent) {
    return undefined;
  }
  const content = onEvent as any;
  return content.toId;
}

function getHandCount(player: Player): number {
  return player.getCardIds(PlayerCardsArea.HandArea).length;
}

function buildBingZhengTargets(room: Room, ai: Player): Player[] {
  return [
    ...getEnemies(room, ai).filter(enemy => getHandCount(enemy) > enemy.Hp),
    ...getFriends(room, ai).filter(friend => getHandCount(friend) < friend.Hp),
  ];
}

function buildZhenGuTargets(room: Room, ai: Player): Player[] {
  const aiHandCount = getHandCount(ai);
  return [
    ...getFriends(room, ai).filter(friend => getHandCount(friend) < aiHandCount),
    ...getEnemies(room, ai).filter(enemy => getHandCount(enemy) > aiHandCount),
  ];
}

function buildXuanHuoTargets(room: Room, ai: Player): Player[] {
  const friends = getFriends(room, ai);
  const enemies = getEnemies(room, ai);
  return [...friends.slice(0, 1), ...enemies.slice(0, 1), ...friends.slice(1), ...enemies.slice(1)];
}

function buildSishuTargets(room: Room, ai: Player): Player[] {
  const hasLebusishu = (player: Player) =>
    player
      .getCardIds(PlayerCardsArea.JudgeArea)
      .some(cardId => Sanguosha.getCardById(cardId).GeneralName === 'lebusishu');
  return [ai, ...getFriends(room, ai)].filter(player => player.Id === ai.Id || hasLebusishu(player));
}

function buildDangZaiTargets(room: Room, ai: Player): Player[] {
  return getFriends(room, ai).filter(player => player.getCardIds(PlayerCardsArea.JudgeArea).length > 0);
}

function buildLeiWeiDiTargets(room: Room, ai: Player): Player[] {
  return [ai, ...getFriends(room, ai)].filter(player => player.Id !== ai.Id);
}

function buildQianXiTargets(room: Room, ai: Player): Player[] {
  return [...getEnemies(room, ai), ...getFriends(room, ai)];
}

function buildWhoHasNoJudgeCard(room: Room, ai: Player): Player[] {
  return getEnemies(room, ai).filter(enemy => enemy.getCardIds(PlayerCardsArea.EquipArea).length > 0);
}

function buildMoveFieldCardPair(room: Room, ai: Player): Player[] {
  const getFieldCardCount = (player: Player) =>
    player.getCardIds(PlayerCardsArea.EquipArea).length + player.getCardIds(PlayerCardsArea.JudgeArea).length;
  const sources = getEnemies(room, ai)
    .filter(enemy => getFieldCardCount(enemy) > 0)
    .sort((a, b) => getFieldCardCount(b) - getFieldCardCount(a));
  const recipients = [ai, ...getFriends(room, ai)];
  return [...sources, ...recipients];
}

function getDyingPlayerId(onEvent?: ServerEventFinder<GameEventIdentifiers>): string | undefined {
  const content = onEvent as any;
  return content?.dying || content?.toId;
}

function getSkillAvailableCards(room: Room, ai: Player, skill: TriggerSkill): CardId[] {
  const areas = (() => {
    try {
      return typeof (skill as any).availableCardAreas === 'function'
        ? ((skill as any).availableCardAreas() as PlayerCardsArea[])
        : [PlayerCardsArea.HandArea, PlayerCardsArea.EquipArea];
    } catch {
      return [PlayerCardsArea.HandArea, PlayerCardsArea.EquipArea];
    }
  })();

  const cards: CardId[] = [];
  for (const area of areas || []) {
    if (area === PlayerCardsArea.OutsideArea) {
      for (const outsideCards of Object.values(ai.getOutsideAreaCards())) {
        cards.push(...(outsideCards as CardId[]));
      }
    } else {
      cards.push(...ai.getCardIds(area));
    }
  }
  return Array.from(new Set(cards));
}

function isCardAvailableForSkill(room: Room, ai: Player, skill: TriggerSkill, cardId: CardId): boolean {
  try {
    return skill.isAvailableCard(ai.Id, room, cardId, [], [], undefined);
  } catch {
    return false;
  }
}

function validateTriggerSkillCards(room: Room, ai: Player, skill: TriggerSkill, cards: CardId[]): boolean {
  const selected: CardId[] = [];
  for (const cardId of cards) {
    try {
      if (!skill.isAvailableCard(ai.Id, room, cardId, selected, [], undefined)) {
        return false;
      }
    } catch {
      return false;
    }
    selected.push(cardId);
  }
  try {
    return skill.cardFilter(room, ai, cards, [], undefined);
  } catch {
    return false;
  }
}

function isJudgeTrueGoodForTarget(matcher: JudgeMatcherEnum): boolean {
  switch (matcher) {
    case JudgeMatcherEnum.BaGuaZhen:
    case JudgeMatcherEnum.BaoNve:
    case JudgeMatcherEnum.LuoShen:
    case JudgeMatcherEnum.HuJi:
    case JudgeMatcherEnum.DuLie:
    case JudgeMatcherEnum.QingXi:
    case JudgeMatcherEnum.ZhuiLie:
      return true;
    default:
      return false;
  }
}

function getJudgeReplacementContext(
  room: Room,
  ai: Player,
  onEvent?: ServerEventFinder<GameEventIdentifiers>,
): { matcher: JudgeMatcherEnum; wantGood: boolean; currentGood: boolean } | undefined {
  if (!onEvent) {
    return undefined;
  }
  const judgeEvent = onEvent as any;
  const targetId = judgeEvent.toId;
  const matcher = judgeEvent.judgeMatcherEnum;
  const judgeCardId = judgeEvent.judgeCardId;
  if (!targetId || matcher === undefined || judgeCardId === undefined || judgeCardId < 0) {
    return undefined;
  }
  try {
    const target = room.getPlayerById(targetId);
    const targetFriendly = target.Id === ai.Id || AiLibrary.areTheyFriendly(ai, target, room.Info.gameMode);
    const currentCard = Sanguosha.getCardById(judgeCardId);
    const currentResult = JudgeMatcher.onJudge(matcher, currentCard);
    const trueGood = isJudgeTrueGoodForTarget(matcher);
    const wantGood = targetFriendly;
    const currentGood = currentResult === trueGood;
    return { matcher, wantGood, currentGood };
  } catch {
    return undefined;
  }
}

function findJudgeReplacementCard(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  matcher: JudgeMatcherEnum,
  wantGood: boolean,
): CardId | undefined {
  const isHuanShi = skill.GeneralName === 'huanshi';
  const candidates = sortCardsByValue(
    isHuanShi ? ai.getCardIds(PlayerCardsArea.HandArea) : getSkillAvailableCards(room, ai, skill),
    room,
  );
  const trueGood = isJudgeTrueGoodForTarget(matcher);
  for (const cardId of candidates) {
    if (!isHuanShi && !isCardAvailableForSkill(room, ai, skill, cardId)) {
      continue;
    }
    try {
      const result = JudgeMatcher.onJudge(matcher, Sanguosha.getCardById(cardId));
      if ((result === trueGood) === wantGood) {
        return cardId;
      }
    } catch {
      // ignore invalid judge card candidate
    }
  }
  return undefined;
}

function shouldReplaceJudge(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  onEvent?: ServerEventFinder<GameEventIdentifiers>,
): boolean {
  const context = getJudgeReplacementContext(room, ai, onEvent);
  if (!context || context.currentGood === context.wantGood) {
    return false;
  }
  return findJudgeReplacementCard(room, ai, skill, context.matcher, context.wantGood) !== undefined;
}

function buildJudgeReplacementUse(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  onEvent?: ServerEventFinder<GameEventIdentifiers>,
): SkillParams | undefined {
  const context = getJudgeReplacementContext(room, ai, onEvent);
  if (!context || context.currentGood === context.wantGood) {
    return undefined;
  }
  const cardId = findJudgeReplacementCard(room, ai, skill, context.matcher, context.wantGood);
  if (cardId === undefined) {
    return undefined;
  }
  return { cardIds: [cardId], toIds: [] };
}

function buildHaoShiUse(room: Room, ai: Player, skill: TriggerSkill): SkillParams | undefined {
  const hand = ai.getCardIds(PlayerCardsArea.HandArea);
  const count = Math.floor(hand.length / 2);
  if (count <= 0) {
    return undefined;
  }
  const eligible = room.getOtherPlayers(ai.Id).filter(player => {
    if (player.Dead) {
      return false;
    }
    try {
      return skill.isAvailableTarget(ai.Id, room, player.Id, [], [], undefined);
    } catch {
      return false;
    }
  });
  if (eligible.length === 0) {
    return undefined;
  }
  eligible.sort((a, b) => {
    const friendlyA = AiLibrary.areTheyFriendly(ai, a, room.Info.gameMode) ? 0 : 1;
    const friendlyB = AiLibrary.areTheyFriendly(ai, b, room.Info.gameMode) ? 0 : 1;
    if (friendlyA !== friendlyB) {
      return friendlyA - friendlyB;
    }
    return a.Hp - b.Hp;
  });
  const target = eligible[0];
  const cards = sortCardsByValue(hand, room).slice(0, count);
  try {
    if (!skill.cardFilter(room, ai, cards, [target.Id], undefined)) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return { cardIds: cards, toIds: [target.Id] };
}

function buildZiShouReforgeUse(room: Room, ai: Player, skill: TriggerSkill): SkillParams | undefined {
  const hand = ai.getCardIds(PlayerCardsArea.HandArea).filter(cardId => {
    try {
      return room.canDropCard(ai.Id, cardId);
    } catch {
      return false;
    }
  });
  if (hand.length === 0) {
    return undefined;
  }
  const sorted = sortCardsByValue(hand, room);
  const suitCards = new Map<number, CardId>();
  for (const cardId of sorted) {
    try {
      const card = Sanguosha.getCardById(cardId);
      if (!suitCards.has(card.Suit)) {
        const value = AiLibrary.getCardValueofCard(cardId).value;
        if (value <= 55) {
          suitCards.set(card.Suit, cardId);
        }
      }
    } catch {
      // ignore invalid card
    }
  }
  const cards = Array.from(suitCards.values());
  if (cards.length === 0) {
    return undefined;
  }
  const ordered = sortCardsByValue(cards, room);
  if (!validateTriggerSkillCards(room, ai, skill, ordered)) {
    return undefined;
  }
  return { cardIds: ordered, toIds: [] };
}

function buildDanShouUse(room: Room, ai: Player, skill: TriggerSkill): SkillParams | undefined {
  const current = (room as any).CurrentPhasePlayer || room.CurrentPlayer;
  if (!current || current.Id === ai.Id) {
    return undefined;
  }
  if (AiLibrary.areTheyFriendly(ai, current, room.Info.gameMode)) {
    return undefined;
  }
  const count = current.getCardIds(PlayerCardsArea.HandArea).length;
  if (count === 0) {
    return { cardIds: [], toIds: [] };
  }
  const available = sortCardsByValue(
    ai.getPlayerCards().filter(cardId => {
      try {
        return room.canDropCard(ai.Id, cardId);
      } catch {
        return false;
      }
    }),
    room,
  );
  if (available.length < count) {
    return undefined;
  }
  const cards = available.slice(0, count);
  if (!validateTriggerSkillCards(room, ai, skill, cards)) {
    return undefined;
  }
  return { cardIds: cards, toIds: [] };
}

function buildJiJingSelectUse(room: Room, ai: Player, skill: TriggerSkill): SkillParams | undefined {
  let targetSum = 0;
  try {
    targetSum = room.getFlag<number>(ai.Id, 'jijing') || 0;
  } catch {
    targetSum = 0;
  }
  if (targetSum <= 0) {
    return undefined;
  }
  const dropable = ai.getPlayerCards().filter(cardId => {
    try {
      return room.canDropCard(ai.Id, cardId);
    } catch {
      return false;
    }
  });
  const subsets = findSubsetsWithPointSum(room, ai, dropable, targetSum, {
    prefer: 'fewest',
    maxResults: 20,
  });
  for (const subset of subsets) {
    try {
      if (validateTriggerSkillCards(room, ai, skill, subset)) {
        return { cardIds: subset, toIds: [] };
      }
    } catch {
      // try next subset
    }
  }
  return undefined;
}

function buildMiJiShadowUse(room: Room, ai: Player, skill: TriggerSkill): SkillParams | undefined {
  let x = 0;
  try {
    x = room.getFlag<number>(ai.Id, 'miji') || 0;
  } catch {
    x = 0;
  }
  if (x <= 0) {
    return undefined;
  }
  const hand = ai.getCardIds(PlayerCardsArea.HandArea);
  if (hand.length <= x) {
    return undefined;
  }
  const friends = getFriends(room, ai).filter(friend => {
    try {
      return skill.isAvailableTarget(ai.Id, room, friend.Id, [], [], undefined);
    } catch {
      return false;
    }
  });
  if (friends.length === 0) {
    return undefined;
  }
  friends.sort((a, b) => getHandCount(a) - getHandCount(b));
  const target = friends[0];
  const cards = sortCardsByValue(hand, room).slice(0, x);
  try {
    if (
      !skill.isAvailableTarget(ai.Id, room, target.Id, cards, [], undefined) ||
      !skill.cardFilter(room, ai, cards, [target.Id], undefined)
    ) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return { cardIds: cards, toIds: [target.Id] };
}

function buildPairSkillParams(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  sources: Player[],
  recipients: Player[],
  withCard: boolean,
): SkillParams | undefined {
  if (withCard) {
    const candidateCards = sortCardsByValue(
      getSkillAvailableCards(room, ai, skill).filter(cardId => isCardAvailableForSkill(room, ai, skill, cardId)),
      room,
    );
    for (const cardId of candidateCards) {
      for (const source of sources) {
        for (const recipient of recipients) {
          if (source.Id === recipient.Id) {
            continue;
          }
          const ids = [source.Id, recipient.Id];
          try {
            if (
              skill.isAvailableTarget(ai.Id, room, source.Id, [cardId], [], undefined) &&
              skill.isAvailableTarget(ai.Id, room, recipient.Id, [cardId], [source.Id], undefined) &&
              skill.targetFilter(room, ai, ids, [cardId], undefined) &&
              skill.cardFilter(room, ai, [cardId], ids, undefined)
            ) {
              return { cardIds: [cardId], toIds: ids };
            }
          } catch {
            // try next pair
          }
        }
      }
    }
    return undefined;
  }

  for (const source of sources) {
    for (const recipient of recipients) {
      if (source.Id === recipient.Id) {
        continue;
      }
      const ids = [source.Id, recipient.Id];
      try {
        if (
          skill.isAvailableTarget(ai.Id, room, source.Id, [], [], undefined) &&
          skill.isAvailableTarget(ai.Id, room, recipient.Id, [], [source.Id], undefined) &&
          skill.targetFilter(room, ai, ids, [], undefined) &&
          skill.cardFilter(room, ai, [], ids, undefined)
        ) {
          return { cardIds: [], toIds: ids };
        }
      } catch {
        // try next pair
      }
    }
  }
  return undefined;
}

function buildFieldMovePairUse(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  withCard: boolean,
): SkillParams | undefined {
  const fieldCount = (player: Player) =>
    player.getCardIds(PlayerCardsArea.EquipArea).length + player.getCardIds(PlayerCardsArea.JudgeArea).length;
  const sources = getEnemies(room, ai)
    .filter(enemy => fieldCount(enemy) > 0)
    .sort((a, b) => fieldCount(b) - fieldCount(a));
  const recipients = [ai, ...getFriends(room, ai)].filter(
    (player, index, array) => array.findIndex(p => p.Id === player.Id) === index,
  );
  return buildPairSkillParams(room, ai, skill, sources, recipients, withCard);
}

function buildEquipMovePairUse(room: Room, ai: Player, skill: TriggerSkill): SkillParams | undefined {
  const equipCount = (player: Player) => player.getCardIds(PlayerCardsArea.EquipArea).length;
  const sources = getEnemies(room, ai)
    .filter(enemy => equipCount(enemy) > 0)
    .sort((a, b) => equipCount(b) - equipCount(a));
  const recipients = [ai, ...getFriends(room, ai)].filter(
    (player, index, array) => array.findIndex(p => p.Id === player.Id) === index,
  );
  return buildPairSkillParams(room, ai, skill, sources, recipients, false);
}

function buildXingZuoTargets(room: Room, ai: Player): Player[] {
  return getEnemies(room, ai)
    .filter(enemy => {
      const handCount = getHandCount(enemy);
      return handCount > 0 && handCount <= 3;
    })
    .sort((a, b) => getHandCount(a) - getHandCount(b));
}

function isEnemyOf(room: Room, ai: Player, playerId?: string): boolean {
  if (!playerId || playerId === ai.Id) {
    return false;
  }
  try {
    return !AiLibrary.areTheyFriendly(ai, room.getPlayerById(playerId), room.Info.gameMode);
  } catch {
    return false;
  }
}

function isFriendOf(room: Room, ai: Player, playerId?: string): boolean {
  if (!playerId) {
    return false;
  }
  if (playerId === ai.Id) {
    return true;
  }
  try {
    return AiLibrary.areTheyFriendly(ai, room.getPlayerById(playerId), room.Info.gameMode);
  } catch {
    return false;
  }
}

function sortHandThenValue(a: CardId, b: CardId, _room?: Room, ai?: Player): number {
  const handA = ai && ai.getCardIds(PlayerCardsArea.HandArea).includes(a) ? 0 : 1;
  const handB = ai && ai.getCardIds(PlayerCardsArea.HandArea).includes(b) ? 0 : 1;
  if (handA !== handB) {
    return handA - handB;
  }
  return AiLibrary.getCardValueofCard(a).value - AiLibrary.getCardValueofCard(b).value;
}

function canDropForAi(room: Room, ai: Player, cardId: CardId): boolean {
  try {
    return room.canDropCard(ai.Id, cardId);
  } catch {
    return false;
  }
}

function findFirstValidTriggerCards(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  candidates: CardId[],
  maxCount: number,
): CardId[] | undefined {
  const picked: CardId[] = [];
  for (const cardId of candidates) {
    if (picked.length >= maxCount) {
      break;
    }
    const attempt = [...picked, cardId];
    if (validateTriggerSkillCards(room, ai, skill, attempt)) {
      picked.push(cardId);
    }
  }
  return picked.length > 0 ? picked : undefined;
}

function buildYinBingUse(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  onEvent?: ServerEventFinder<GameEventIdentifiers>,
): SkillParams | undefined {
  if (onEvent && EventPacker.getIdentifier(onEvent) !== GameEventIdentifiers.PhaseStageChangeEvent) {
    // Damage-triggered removal is handled automatically by the game flow.
    return undefined;
  }
  const hand = ai.getCardIds(PlayerCardsArea.HandArea);
  const candidates = sortCardsByValue(
    hand.filter(cardId => {
      try {
        return !Sanguosha.getCardById(cardId).is(CardType.Basic) && isCardAvailableForSkill(room, ai, skill, cardId);
      } catch {
        return false;
      }
    }),
    room,
  );
  if (candidates.length === 0) {
    return undefined;
  }
  const maxCount = hand.length > ai.Hp ? 2 : 1;
  const drained = findFirstValidTriggerCards(room, ai, skill, candidates, maxCount);
  return drained ? { cardIds: drained, toIds: [] } : undefined;
}

function buildTuiFengUse(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  onEvent?: ServerEventFinder<GameEventIdentifiers>,
): SkillParams | undefined {
  if (!onEvent || EventPacker.getIdentifier(onEvent) !== GameEventIdentifiers.DamageEvent) {
    return undefined;
  }
  const hand = ai.getCardIds(PlayerCardsArea.HandArea);
  const candidates = sortCardsByValue(
    hand.filter(cardId => isCardAvailableForSkill(room, ai, skill, cardId)),
    room,
  );
  for (const cardId of candidates) {
    if (isDefensiveCard(cardId) && ai.Hp <= 1 && hand.length <= 1) {
      continue;
    }
    if (validateTriggerSkillCards(room, ai, skill, [cardId])) {
      return { cardIds: [cardId], toIds: [] };
    }
  }
  return undefined;
}

function buildBiaoZhaoUse(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  onEvent?: ServerEventFinder<GameEventIdentifiers>,
): SkillParams | undefined {
  if (onEvent && EventPacker.getIdentifier(onEvent) !== GameEventIdentifiers.PhaseStageChangeEvent) {
    return undefined;
  }
  if (ai.Hp <= 1) {
    return undefined;
  }
  const hand = ai.getCardIds(PlayerCardsArea.HandArea);
  const candidates = sortCardsByValue(
    hand.filter(cardId => isCardAvailableForSkill(room, ai, skill, cardId)),
    room,
  );
  for (const cardId of candidates) {
    if (ai.Hp <= 2 && hand.length <= 1 && isDefensiveCard(cardId)) {
      continue;
    }
    if (validateTriggerSkillCards(room, ai, skill, [cardId])) {
      return { cardIds: [cardId], toIds: [] };
    }
  }
  return undefined;
}

function buildZhiWeiTargets(room: Room, ai: Player): Player[] {
  return [...getFriends(room, ai)].reverse();
}

function buildLianZhenTargets(room: Room, ai: Player): Player[] {
  const byCardGain = (a: Player, b: Player) => getHandCount(b) - getHandCount(a) || b.MaxHp - a.MaxHp || b.Hp - a.Hp;
  return [...getFriends(room, ai)].sort(byCardGain).concat([...getEnemies(room, ai)].sort(byCardGain));
}

function buildWuQuUse(room: Room, ai: Player, skill: TriggerSkill): SkillParams | undefined {
  const hand = ai.getCardIds(PlayerCardsArea.HandArea);
  if (hand.length === 0) {
    return undefined;
  }
  const maxPoint = hand.reduce<number>((max, cardId) => Math.max(max, getCardPoint(cardId)), 0);
  if (maxPoint < 10) {
    return undefined;
  }
  const targets = getEnemies(room, ai)
    .filter(enemy => {
      try {
        return skill.isAvailableTarget(ai.Id, room, enemy.Id, [], [], undefined);
      } catch {
        return false;
      }
    })
    .sort((a, b) => getHandCount(a) - getHandCount(b) || a.Hp - b.Hp);
  if (targets.length === 0) {
    return undefined;
  }
  const toIds = [targets[0].Id];
  try {
    if (!skill.targetFilter(room, ai, toIds, [], undefined) || !skill.cardFilter(room, ai, [], toIds, undefined)) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return { cardIds: [], toIds };
}

function buildPoJunUse(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  onEvent?: ServerEventFinder<GameEventIdentifiers>,
): SkillParams | undefined {
  if (!onEvent) {
    return undefined;
  }
  const aim = onEvent as ServerEventFinder<GameEventIdentifiers.AimEvent>;
  const casterId = aim.fromId;
  if (!isEnemyOf(room, ai, casterId)) {
    return undefined;
  }
  let caster: Player;
  try {
    caster = room.getPlayerById(casterId);
  } catch {
    return undefined;
  }
  const candidates = sortCardsByValue(
    ai.getCardIds(PlayerCardsArea.HandArea).filter(cardId => {
      try {
        return canDropForAi(room, ai, cardId) && isCardAvailableForSkill(room, ai, skill, cardId);
      } catch {
        return false;
      }
    }),
    room,
  );
  let best: { cardId: CardId; score: number } | undefined;
  for (const cardId of candidates) {
    if (isDefensiveCard(cardId) && ai.Hp <= 2) {
      continue;
    }
    let card: ReturnType<typeof Sanguosha.getCardById>;
    try {
      card = Sanguosha.getCardById(cardId);
    } catch {
      continue;
    }
    const value = AiLibrary.getCardValueofCard(cardId).value;
    let score = 0;
    if (card.is(CardType.Equip)) {
      score = 85 - value * 0.45 + (caster.Hp <= 2 ? 15 : 0);
    } else if (card.is(CardType.Trick)) {
      score = (getHandCount(caster) > 0 ? 70 : 15) - value * 0.45;
    } else if (card.is(CardType.Basic)) {
      score = 42 - value * 0.35 + (caster.Hp <= 1 ? 10 : 0);
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { cardId, score };
    }
  }
  if (!best || !validateTriggerSkillCards(room, ai, skill, [best.cardId])) {
    return undefined;
  }
  return { cardIds: [best.cardId], toIds: [] };
}

function triggerSkillRequiresParams(room: Room, ai: Player, skill: TriggerSkill): boolean {
  const targetCount = getNumberOfTargets(skill);
  if (targetCount && targetCount.min > 0) {
    return true;
  }
  try {
    return !skill.cardFilter(room, ai, [], [], undefined);
  } catch {
    return true;
  }
}

function triggerSkillParamConfigs(): Record<string, TriggerSkillAiConfig> {
  return {
    fangzhu: { target: 'enemy', minTargets: 1, maxTargets: 1, ignoreCards: true },
    wulie: { target: 'friend', minTargets: 1, maxTargets: 1, ignoreCards: true },
    yinghun: { target: 'enemy', minTargets: 1, maxTargets: 1, ignoreCards: true },
    zaiqi: { target: 'friend', minTargets: 1, maxTargets: 3, ignoreCards: true },
    biluan: { target: 'self', ignoreTargets: true, maxCards: 1 },
    bingzheng: {
      target: (room, ai) => buildBingZhengTargets(room, ai),
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    },
    fangtong: { target: 'self', ignoreTargets: true, maxCards: 1 },
    hongyuan: { target: 'friend', minTargets: 1, maxTargets: 2, ignoreCards: true },
    jiqiao: { target: 'self', ignoreTargets: true, maxCards: 3 },
    liubei_shichou: { target: 'enemy', maxTargets: 1, maxCards: 1 },
    lizhan: { target: 'wounded-friend-or-self', minTargets: 1, maxTargets: 5, ignoreCards: true },
    mozhi: { target: 'enemy', minTargets: 1, maxTargets: 1, maxCards: 1 },
    qianya: { target: 'friend', maxTargets: 1, maxCards: 1, invoke: false },
    shanxi: { target: 'enemy', maxTargets: 1, maxCards: 1 },
    shichou: { target: 'enemy', minTargets: 1, maxTargets: 4, ignoreCards: true },
    shijian: { target: 'self', ignoreTargets: true, maxCards: 1 },
    shuimeng: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    tianming: { target: 'self', ignoreTargets: true, maxCards: 2 },
    wenji: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    xiaoguo: { target: 'self', ignoreTargets: true, maxCards: 1 },
    yingyuan: { target: 'friend', maxTargets: 1, ignoreCards: true },
    yuanhu: { target: 'friend', maxTargets: 1, maxCards: 1 },
    zhaolie: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    zhenwei: { target: 'self', ignoreTargets: true, maxCards: 1 },
    cixiao: { target: 'friend', maxTargets: 1, maxCards: 1 },
    suiren: { target: 'friend', maxTargets: 1, ignoreCards: true },
    xiangshu: { target: 'wounded-friend', maxTargets: 1, ignoreCards: true },
    yizheng: { target: 'friend', maxTargets: 1, ignoreCards: true },
    zhuide: { target: 'friend', maxTargets: 1, ignoreCards: true },
    jianxiang: { target: 'friend-or-self', maxTargets: 1, ignoreCards: true },
    qizhi: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    weili: { target: 'friend', maxTargets: 1, ignoreCards: true },
    jujian: { target: 'friend', maxTargets: 1, maxCards: 1 },
    std_xuanfeng: { target: 'enemy', minTargets: 1, maxTargets: 2, ignoreCards: true },
    xuanfeng: { target: 'enemy', minTargets: 1, maxTargets: 2, ignoreCards: true },
    xuanhuo: {
      target: (room, ai) => buildXuanHuoTargets(room, ai),
      minTargets: 2,
      maxTargets: 2,
      minCardCount: 2,
      maxCards: 2,
    },
    guidao: {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill, onEvent) => buildJudgeReplacementUse(room, ai, skill, onEvent),
    },
    shebian: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    shensu: { target: 'enemy', maxTargets: 1, maxCards: 1 },
    tianxiang: { target: 'enemy', maxTargets: 1, maxCards: 1 },
    fenwei: { target: 'friend', minTargets: 1, maxTargets: 5, ignoreCards: true },
    guicai: {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill, onEvent) => buildJudgeReplacementUse(room, ai, skill, onEvent),
    },
    lianying: { target: 'friend-or-self', minTargets: 1, maxTargets: 5, ignoreCards: true },
    liuli: { target: 'enemy', maxTargets: 1, maxCards: 1 },
    qingjian: { target: 'friend', maxTargets: 1, maxCards: 1 },
    tuxi: { target: 'enemy', minTargets: 1, maxTargets: 2, ignoreCards: true },
    sheyi: {
      target: 'self',
      ignoreTargets: true,
      maxCards: 5,
      invoke: (room, ai, skill, onEvent) => {
        const damagedId = getDamagedPlayerId(onEvent);
        if (!damagedId) {
          return false;
        }
        try {
          const damaged = room.getPlayerById(damagedId);
          const damage = (onEvent as any)?.damage || 1;
          return (
            AiLibrary.areTheyFriendly(ai, damaged, room.Info.gameMode) &&
            damaged.Hp <= damage &&
            ai.getCardIds(PlayerCardsArea.HandArea).length >= ai.Hp
          );
        } catch {
          return false;
        }
      },
    },
    anyong: {
      target: 'self',
      ignoreTargets: true,
      maxCards: 1,
      invoke: (room, ai, skill, onEvent) => {
        const damagedId = getDamagedPlayerId(onEvent);
        if (!damagedId) {
          return false;
        }
        try {
          const damaged = room.getPlayerById(damagedId);
          return !AiLibrary.areTheyFriendly(ai, damaged, room.Info.gameMode) && damaged.Hp > 1;
        } catch {
          return false;
        }
      },
    },
    dangzai: {
      target: (room, ai) => buildDangZaiTargets(room, ai),
      maxTargets: 1,
      ignoreCards: true,
    },
    decade_shejian: { target: 'self', ignoreTargets: true, minCardCount: 2, maxCards: 2 },
    jianliang: { target: 'friend-or-self', minTargets: 1, maxTargets: 2, ignoreCards: true },
    langxi: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    lulve: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    mingluan: { target: 'self', ignoreTargets: true, maxCards: 1 },
    shunshi: { target: 'friend', maxTargets: 1, maxCards: 1 },
    sidao: { target: 'enemy', maxTargets: 1, maxCards: 1 },
    yechou: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    zhenge: { target: 'friend', maxTargets: 1, ignoreCards: true },
    fubi: { target: 'friend', maxTargets: 1, ignoreCards: true },
    yuejian: { target: 'self', ignoreTargets: true, minCardCount: 2, maxCards: 2 },
    zhi_shanxi: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    jieming: { target: 'friend-or-self', maxTargets: 1, ignoreCards: true },
    binghuo: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    gaoyuan: { target: 'friend', maxTargets: 1, maxCards: 1 },
    huantu: { target: 'enemy', maxTargets: 1, maxCards: 1 },
    jimeng: {
      target: 'enemy',
      maxTargets: 1,
      ignoreCards: true,
      invoke: (room, ai) => ai.Hp <= 2,
    },
    jinfan: { target: 'self', ignoreTargets: true, maxCards: 3 },
    shuaiyan: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    shuliang: { target: 'self', ignoreTargets: true, maxCards: 1 },
    xuewei: { target: 'friend', maxTargets: 1, ignoreCards: true },
    yingfeng: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    yingjian: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    zhongzuo: { target: 'friend-or-self', maxTargets: 1, ignoreCards: true },
    baoshu: { target: 'friend', minTargets: 1, maxTargets: 5, ignoreCards: true },
    bifa: { target: 'enemy', maxTargets: 1, maxCards: 1 },
    souying: { target: 'self', ignoreTargets: true, maxCards: 1 },
    wuniang: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    zhennan: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    zhuihuan: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    qiaobian: { target: 'self', ignoreTargets: true, maxCards: 1 },
    sishu: {
      target: (room, ai) => buildSishuTargets(room, ai),
      maxTargets: 1,
      ignoreCards: true,
    },
    jiexun: { target: 'friend', maxTargets: 1, ignoreCards: true },
    juexiang: { target: 'friend', maxTargets: 1, ignoreCards: true },
    liexian: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    hexian: { target: 'friend', maxTargets: 1, ignoreCards: true },
    xunyi: { target: 'friend', maxTargets: 1, ignoreCards: true },
    huituo: { target: 'friend', maxTargets: 1, ignoreCards: true },
    xingxue: { target: 'friend-or-self', minTargets: 1, maxTargets: 5, ignoreCards: true },
    chunlao: { target: 'self', ignoreTargets: true, maxCards: 1 },
    zhiyu: { target: 'friend-or-self', maxTargets: 1, ignoreCards: true },
    guanwei: { target: 'self', ignoreTargets: true, maxCards: 1 },
    qinguo: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    xunxian: { target: 'friend', maxTargets: 1, ignoreCards: true },
    youdi: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    cuike: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    dangmo: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    dawu: { target: 'friend-or-self', minTargets: 1, maxTargets: 4, maxCards: 4 },
    kuangfeng: { target: 'enemy', maxTargets: 1, maxCards: 1 },
    congjian: { target: 'friend', maxTargets: 1, maxCards: 1 },
    kongsheng: { target: 'self', ignoreTargets: true, maxCards: 3 },
    lei_weidi: {
      target: (room, ai) => buildLeiWeiDiTargets(room, ai),
      minTargets: 1,
      maxTargets: 3,
      maxCards: 3,
    },
    liangyin: { target: 'friend', maxTargets: 1, ignoreCards: true },
    zhengrong: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    zhengu: {
      target: (room, ai) => buildZhenGuTargets(room, ai),
      maxTargets: 1,
      ignoreCards: true,
    },
    duodao: { target: 'self', ignoreTargets: true, maxCards: 1 },
    juece: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    longyin: { target: 'self', ignoreTargets: true, maxCards: 1 },
    qiuyuan: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    renxin: { target: 'self', ignoreTargets: true, maxCards: 1 },
    xiansi: { target: 'enemy', minTargets: 1, maxTargets: 2, ignoreCards: true },
    yuce: { target: 'self', ignoreTargets: true, maxCards: 1 },
    zhiyan: { target: 'friend-or-self', maxTargets: 1, ignoreCards: true },
    mou_jieyue: { target: 'friend', maxTargets: 1, ignoreCards: true },
    xiayuan: { target: 'self', ignoreTargets: true, minCardCount: 2, maxCards: 2 },
    jiaojin: { target: 'self', ignoreTargets: true, maxCards: 1 },
    pingkou: { target: 'enemy', minTargets: 1, maxTargets: 4, ignoreCards: true },
    qiangzhi: { target: 'enemy', maxTargets: 1, ignoreCards: true },
    '#chaofeng': { target: 'self', ignoreTargets: true, maxCards: 1 },
    '#zhenliang': { target: 'friend-or-self', maxTargets: 1, ignoreCards: true },
    '#luanji': { target: 'friend', maxTargets: 1, ignoreCards: true },
    '#yanyu': { target: 'male-friend-or-self', maxTargets: 1, ignoreCards: true },
    '#jiewei': {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill) => buildFieldMovePairUse(room, ai, skill, true),
    },
    '#chunlao': { target: 'self', ignoreTargets: true, maxCards: 1 },
    '#zhukou': { target: 'enemy', minTargets: 2, maxTargets: 2, ignoreCards: true },
    '#jishe': { target: 'enemy', minTargets: 1, maxTargets: 4, ignoreCards: true },
    '#fangquan': { target: 'friend', maxTargets: 1, maxCards: 1 },
    '#qiaobian': { target: 'enemy', minTargets: 1, maxTargets: 2, ignoreCards: true },
    '##qiaobian': {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill) => buildFieldMovePairUse(room, ai, skill, false),
    },
    '##tunchu': { target: 'self', ignoreTargets: true, maxCards: 1 },
    '#yiji': { target: 'friend', maxTargets: 1, minCardCount: 1, maxCards: 2 },
    '#choose_shoufu': { target: 'enemy', maxTargets: 1, maxCards: 1 },
    '#haoshi': {
      target: 'friend',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill) => buildHaoShiUse(room, ai, skill),
    },
    '#mingren': { target: 'self', ignoreTargets: true, maxCards: 1 },
    '#juzhan': { target: 'enemy', maxTargets: 1, ignoreCards: true },
    '#liangyin': { target: 'enemy', maxTargets: 1, ignoreCards: true },
    '#draw_kuizhu': {
      target: (room, ai) => [ai, ...getFriends(room, ai)],
      minTargets: 1,
      maxTargets: 4,
      ignoreCards: true,
    },
    '#damage_kuizhu': { target: 'enemy', minTargets: 1, maxTargets: 6, ignoreCards: true },
    '##jilve': {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill, onEvent) => buildJudgeReplacementUse(room, ai, skill, onEvent),
    },
    '####jilve': { target: 'enemy', maxTargets: 1, ignoreCards: true },
    '#zuoxing': { target: 'self', ignoreTargets: true, ignoreCards: true },
    '#shadow_pinghe': { target: 'any', maxTargets: 1, maxCards: 1 },
    '#quanji': { target: 'self', ignoreTargets: true, maxCards: 1 },
    '#zishou': {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill) => buildZiShouReforgeUse(room, ai, skill),
    },
    '#danshou': {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill) => buildDanShouUse(room, ai, skill),
    },
    '#xingzuo': {
      target: (room, ai) => buildXingZuoTargets(room, ai),
      maxTargets: 1,
      ignoreCards: true,
    },
    '#xushen': { target: 'friend', maxTargets: 1, ignoreCards: true },
    '#zhanyuan': { target: 'self', ignoreTargets: true, ignoreCards: true },
    '#shadow_lilu': { target: 'friend', maxTargets: 1, minCardCount: 1, maxCards: 1 },
    '#shadow_jijing': {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill) => buildJiJingSelectUse(room, ai, skill),
    },
    '#shadow_panshi': { target: 'any', maxTargets: 1, maxCards: 1 },
    '#rangjie_select': {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill) => buildFieldMovePairUse(room, ai, skill, false),
    },
    '#miji': {
      target: 'friend',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill) => buildMiJiShadowUse(room, ai, skill),
    },
    '#yongjin_move': {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill) => buildEquipMovePairUse(room, ai, skill),
    },
    '##xunyi': { target: 'friend', maxTargets: 1, ignoreCards: true },
    yinbing: {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill, onEvent) => buildYinBingUse(room, ai, skill, onEvent),
    },
    tuifeng: {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill, onEvent) => buildTuiFengUse(room, ai, skill, onEvent),
    },
    zongkui: {
      target: (room, ai) => getEnemies(room, ai).sort((a, b) => a.Hp - b.Hp || getHandCount(b) - getHandCount(a)),
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    },
    biaozhao: {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill, onEvent) => buildBiaoZhaoUse(room, ai, skill, onEvent),
    },
    zhiwei: {
      target: (room, ai) => buildZhiWeiTargets(room, ai),
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    },
    xili: {
      target: 'self',
      ignoreTargets: true,
      minCardCount: 1,
      maxCards: 1,
      cardSort: sortHandThenValue,
      cardFilter: (cardId, room, ai) => canDropForAi(room, ai, cardId),
      invoke: (room, ai, skill, onEvent) => {
        const content = onEvent as any;
        const sourceId = content?.fromId;
        const targetId = content?.toId;
        if (!sourceId || !targetId || sourceId === ai.Id || targetId === ai.Id) {
          return false;
        }
        return isFriendOf(room, ai, sourceId) && isEnemyOf(room, ai, targetId);
      },
    },
    pve_classic_tianji: {
      target: 'self',
      ignoreTargets: true,
      minCardCount: 1,
      maxCards: 1,
      cardSort: sortHandThenValue,
      cardFilter: (cardId, room, ai) => canDropForAi(room, ai, cardId),
      invoke: (room, ai, skill, onEvent) => {
        const content = onEvent as any;
        const targetId = content?.playerId || room.CurrentPlayer?.Id;
        return isEnemyOf(room, ai, targetId);
      },
    },
    pve_classic_lianzhen: {
      target: (room, ai) => buildLianZhenTargets(room, ai),
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    },
    '####pve_classic_guyong': {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill) => buildWuQuUse(room, ai, skill),
    },
    '#####pve_classic_guyong': {
      target: 'self',
      ignoreTargets: true,
      ignoreCards: true,
      customBuild: (room, ai, skill, onEvent) => buildPoJunUse(room, ai, skill, onEvent),
    },
  };
}

const TRIGGER_PARAM_CONFIGS = triggerSkillParamConfigs();

const triggerSkillInvokeConfigs: Record<string, TriggerSkillAiConfig> = {
  // Optional triggers whose usage needs a little judgement or should be skipped by default.
  fenji: {
    invoke: (room, ai, skill, onEvent) => {
      const content = onEvent as any;
      const playerId = content?.toId || content?.fromId;
      if (!playerId || ai.Hp <= 1) {
        return false;
      }
      try {
        return AiLibrary.areTheyFriendly(ai, room.getPlayerById(playerId), room.Info.gameMode);
      } catch {
        return false;
      }
    },
  },
  qianya: { invoke: false },
  shijian: {
    invoke: (room, ai, skill, onEvent) => {
      const content = onEvent as any;
      const playerId = content?.fromId || content?.playerId;
      if (!playerId) {
        return false;
      }
      try {
        return AiLibrary.areTheyFriendly(ai, room.getPlayerById(playerId), room.Info.gameMode);
      } catch {
        return false;
      }
    },
  },
  renxin: {
    invoke: (room, ai, skill, onEvent) => {
      const damagedId = getDamagedPlayerId(onEvent);
      if (!damagedId) {
        return false;
      }
      try {
        const damaged = room.getPlayerById(damagedId);
        return AiLibrary.areTheyFriendly(ai, damaged, room.Info.gameMode) && damaged.Hp <= 1;
      } catch {
        return false;
      }
    },
  },
  sheyi: { invoke: true },
  huanshi: {
    invoke: (room, ai, skill, onEvent) => shouldReplaceJudge(room, ai, skill, onEvent),
  },
  tianming: { invoke: true },
  qiaobian: {
    invoke: (room, ai, skill, onEvent) => {
      const content = onEvent as any;
      if (content?.toPlayer !== ai.Id) {
        return false;
      }
      const phase = content?.to;
      if (phase === PlayerPhase.DropCardStage) {
        return ai.getCardIds(PlayerCardsArea.HandArea).length > ai.getMaxCardHold(room);
      }
      if (phase === PlayerPhase.JudgeStage) {
        return ai.getCardIds(PlayerCardsArea.JudgeArea).length > 0;
      }
      if (phase === PlayerPhase.DrawCardStage) {
        return getEnemies(room, ai).filter(e => getHandCount(e) > 0).length >= 2;
      }
      if (phase === PlayerPhase.PlayCardStage) {
        return !ai.getPlayerCards().some(card => {
          try {
            return ai.canUseCard(room, card);
          } catch {
            return false;
          }
        });
      }
      return false;
    },
  },
  shensu: {
    invoke: (room, ai, skill, onEvent) => {
      const content = onEvent as any;
      if (content?.toPlayer !== ai.Id) {
        return false;
      }
      if (content?.to === PlayerPhase.PlayCardStage) {
        return ai.getPlayerCards().length > 0;
      }
      return content?.to === PlayerPhase.JudgeStage || content?.to === PlayerPhase.DropCardStage;
    },
  },
  fangquan: {
    invoke: (room, ai) => {
      if (getFriends(room, ai).length === 0) {
        return false;
      }
      if (ai.getCardIds(PlayerCardsArea.HandArea).length === 0) {
        return false;
      }
      return !ai.getPlayerCards().some(card => {
        try {
          return ai.canUseCard(room, card);
        } catch {
          return false;
        }
      });
    },
  },
  jushou: {
    invoke: (room, ai) => ai.isFaceUp() && (ai.getCardIds(PlayerCardsArea.HandArea).length <= 3 || ai.Hp <= 2),
  },
  haoshi: {
    invoke: (room, ai) => getFriends(room, ai).length > 0 || ai.getCardIds(PlayerCardsArea.HandArea).length <= 2,
  },
  '#shuangxiong': { invoke: true },
  '#shenshi': { invoke: true },
  '#xueyi': { invoke: true },
  '#fubi': { invoke: true },
  '#longhun': { invoke: true },
  '##longhun': { invoke: true },
  '#jianying': { invoke: true },
  '#qimou': { invoke: true },
  lvli: {
    invoke: true,
  },
  '#zhijian': { invoke: true },
  '###jilve': { invoke: true },
  '#qixing': { invoke: true },
  '#zuoxing': { invoke: true },
  '#jiushi': { invoke: true },
  '#qiangzhi': { invoke: true },
  '#jijun': { invoke: true },
  '#manyi': { invoke: true },
  '#zhanyuan': { invoke: true },
  '#pingjian': { invoke: true },
  '##lihuo': { invoke: true },
  '#jibing': { invoke: true },
  '#wanlan': { invoke: true },
  '####xianzhen': {
    invoke: (room, ai, skill, onEvent) => {
      const content = onEvent as any;
      if (!content?.toId) {
        return false;
      }
      try {
        const target = room.getPlayerById(content.toId);
        return target.Id !== ai.Id && !AiLibrary.areTheyFriendly(ai, target, room.Info.gameMode);
      } catch {
        return false;
      }
    },
  },
  wanlan: {
    invoke: (room, ai, skill, onEvent) => {
      const dyingId = getDyingPlayerId(onEvent);
      if (!dyingId) {
        return false;
      }
      try {
        const dying = room.getPlayerById(dyingId);
        return dying.Id === ai.Id || AiLibrary.areTheyFriendly(ai, dying, room.Info.gameMode);
      } catch {
        return false;
      }
    },
  },
  qianxun: {
    invoke: (room, ai, skill, onEvent) => isEnemyOf(room, ai, (onEvent as any)?.fromId),
  },
  faen: {
    invoke: (room, ai, skill, onEvent) => {
      const targetId = (onEvent as any)?.toId;
      return !targetId || isFriendOf(room, ai, targetId);
    },
  },
  kangkai: {
    invoke: (room, ai, skill, onEvent) => {
      const targetId = (onEvent as any)?.toId;
      return !targetId || isFriendOf(room, ai, targetId);
    },
  },
  xibing: {
    invoke: (room, ai, skill, onEvent) => isEnemyOf(room, ai, (onEvent as any)?.fromId),
  },
  jilei: {
    invoke: (room, ai, skill, onEvent) => isEnemyOf(room, ai, (onEvent as any)?.fromId),
  },
  jinqu: {
    invoke: (room, ai) => {
      const qizhiTimes = ai.hasUsedSkillTimes('qizhi');
      return qizhiTimes > 0 && qizhiTimes >= getHandCount(ai);
    },
  },
  qingzhong: {
    invoke: (room, ai) => {
      const otherHandCounts = room.AlivePlayers.filter(player => player.Id !== ai.Id).map(player =>
        getHandCount(player),
      );
      if (otherHandCounts.length === 0) {
        return false;
      }
      return getHandCount(ai) + 2 <= Math.min(...otherHandCounts);
    },
  },
  '#wanwei': {
    invoke: (room, ai, skill, onEvent) => {
      const dyingId = getDyingPlayerId(onEvent);
      if (!dyingId) {
        return false;
      }
      try {
        const dying = room.getPlayerById(dyingId);
        if (!AiLibrary.areTheyFriendly(ai, dying, room.Info.gameMode)) {
          return false;
        }
        const canSelfRescue = ai.getCardIds(PlayerCardsArea.HandArea).some(cardId => {
          const name = Sanguosha.getCardById(cardId).GeneralName;
          return name === 'peach' || name === 'alcohol';
        });
        return canSelfRescue || dying.Role === PlayerRole.Lord;
      } catch {
        return false;
      }
    },
  },
};

export function getTriggerSkillParamConfig(skillName: string): TriggerSkillAiConfig | undefined {
  return TRIGGER_PARAM_CONFIGS[skillName];
}

export function buildGenericTriggerSkillResponse(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  onEvent?: ServerEventFinder<GameEventIdentifiers>,
): GenericTriggerSkillResponse | undefined {
  try {
    if (skill.isSideEffectSkill && skill.isSideEffectSkill()) {
      return undefined;
    }
  } catch {
    // ignore
  }

  const paramConfig = TRIGGER_PARAM_CONFIGS[skill.Name];
  const invokeConfig = triggerSkillInvokeConfigs[skill.Name];
  if (paramConfig?.invoke !== undefined) {
    if (typeof paramConfig.invoke === 'function') {
      if (!paramConfig.invoke(room, ai, skill, onEvent)) {
        return undefined;
      }
    } else if (!paramConfig.invoke) {
      return undefined;
    }
  }
  if (invokeConfig?.invoke !== undefined) {
    if (typeof invokeConfig.invoke === 'function') {
      if (!invokeConfig.invoke(room, ai, skill, onEvent)) {
        return undefined;
      }
    } else if (!invokeConfig.invoke) {
      return undefined;
    }
  }

  // Hidden shadow sub-skills are often driven by an explicit parent skill flow
  // and require very specific parameters. Leave them to their parent skill's AI
  // unless a strategy is explicitly registered above.
  if (!paramConfig && !invokeConfig && skill.isShadowSkill && skill.isShadowSkill()) {
    return undefined;
  }

  if (paramConfig) {
    const params: SkillParams | undefined = paramConfig.customBuild
      ? paramConfig.customBuild(room, ai, skill, onEvent)
      : findSkillParams(room, ai, skill, {
          ...paramConfig,
          targetMode: paramConfig.target,
        });
    if (!params) {
      return undefined;
    }
    return {
      fromId: ai.Id,
      invoke: skill.Name,
      cardIds: params.cardIds.length > 0 ? params.cardIds : undefined,
      toIds: params.toIds.length > 0 ? params.toIds : undefined,
    };
  }

  if (!paramConfig && !invokeConfig && triggerSkillRequiresParams(room, ai, skill)) {
    // Never emit an invoke event without required cards/targets when no
    // parameter strategy is registered for the skill.
    return undefined;
  }

  return {
    fromId: ai.Id,
    invoke: skill.Name,
  };
}
