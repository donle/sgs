import { AiLibrary } from 'core/ai/ai_lib';
import { CardId } from 'core/cards/libs/card_props';
import { GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import { Sanguosha } from 'core/game/engine';
import { JudgeMatcher, JudgeMatcherEnum } from 'core/shares/libs/judge_matchers';
import { PlayerPhase } from 'core/game/stage_processor';
import type { Player } from 'core/player/player';
import { PlayerCardsArea, PlayerRole } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';
import {
  BuildSkillParamsOptions,
  findSkillParams,
  findSubsetsWithPointSum,
  getTargetCandidates,
  SkillParams,
  sortCardsByValue,
  TargetMode,
} from './ai_helpers';

export interface TriggerSkillAiConfig extends BuildSkillParamsOptions {
  target?: TargetMode;
  invoke?: boolean | ((room: Room, ai: Player, skill: TriggerSkill, onEvent?: ServerEventFinder<GameEventIdentifiers>) => boolean);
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

function isFriendlyEventTarget(
  room: Room,
  ai: Player,
  onEvent?: ServerEventFinder<GameEventIdentifiers>,
): boolean {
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
    const targetFriendly =
      target.Id === ai.Id || AiLibrary.areTheyFriendly(ai, target, room.Info.gameMode);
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
  const hand = ai
    .getCardIds(PlayerCardsArea.HandArea)
    .filter(cardId => {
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
      return (
        content?.to === PlayerPhase.JudgeStage ||
        content?.to === PlayerPhase.DropCardStage
      );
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
    invoke: (room, ai) =>
      ai.isFaceUp() &&
      (ai.getCardIds(PlayerCardsArea.HandArea).length <= 3 || ai.Hp <= 2),
  },
  haoshi: {
    invoke: (room, ai) => {
      return (
        getFriends(room, ai).length > 0 ||
        ai.getCardIds(PlayerCardsArea.HandArea).length <= 2
      );
    },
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

  return {
    fromId: ai.Id,
    invoke: skill.Name,
  };
}
