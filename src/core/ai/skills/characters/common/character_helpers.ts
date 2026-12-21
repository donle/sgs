import { AiLibrary } from 'core/ai/ai_lib';
import type { ActiveSkillTrigger, TriggerSkillTrigger } from 'core/ai/ai_skill_trigger';
import {
  BuildSkillParamsOptions,
  findSkillParams,
  getCardPoint,
  SkillParams,
  sortCardsByValue,
} from 'core/ai/skills/generic/ai_helpers';
import { GenericActiveSkillTrigger, GenericTriggerSkillTrigger } from 'core/ai/skills/generic/default_ai';
import type { CardType } from 'core/cards/card';
import type { CardId, CardSuit } from 'core/cards/libs/card_props';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import { Sanguosha } from 'core/game/engine';
import type { Player } from 'core/player/player';
import { PlayerCardsArea, PlayerId } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import { JudgeMatcher, JudgeMatcherEnum } from 'core/shares/libs/judge_matchers';
import type { ActiveSkill, TriggerSkill } from 'core/skills/skill';

export abstract class CharacterActiveSkillTrigger extends GenericActiveSkillTrigger {
  public readonly skillTrigger = ((room: Room, ai: Player, skill: ActiveSkill) =>
    this.decide(room, ai, skill)) as ActiveSkillTrigger<ActiveSkill>;

  protected abstract decide(
    room: Room,
    ai: Player,
    skill: ActiveSkill,
  ): ClientEventFinder<GameEventIdentifiers.SkillUseEvent> | undefined;
}

export abstract class CharacterTriggerSkillTrigger extends GenericTriggerSkillTrigger {
  public readonly skillTrigger = ((
    room: Room,
    ai: Player,
    skill: TriggerSkill,
    onEvent?: ServerEventFinder<GameEventIdentifiers>,
  ) => this.decide(room, ai, skill, onEvent)) as TriggerSkillTrigger<TriggerSkill, GameEventIdentifiers>;

  protected abstract decide(
    room: Room,
    ai: Player,
    skill: TriggerSkill,
    onEvent?: ServerEventFinder<GameEventIdentifiers>,
  ): ClientEventFinder<GameEventIdentifiers.AskForSkillUseEvent> | undefined;
}

export function getEnemies(room: Room, ai: Player): Player[] {
  return AiLibrary.sortEnemiesByRole(room, ai);
}

export function getFriends(room: Room, ai: Player): Player[] {
  return AiLibrary.sortFriendsFromWeakToStrong(room, ai);
}

export function getOthers(room: Room, ai: Player): Player[] {
  return room.getOtherPlayers(ai.Id);
}

export function isFriendly(room: Room, ai: Player, playerOrId: Player | PlayerId): boolean {
  try {
    const player = typeof playerOrId === 'string' ? room.getPlayerById(playerOrId) : playerOrId;
    return player.Id === ai.Id || AiLibrary.areTheyFriendly(ai, player, room.Info.gameMode);
  } catch {
    return false;
  }
}

export function isEnemy(room: Room, ai: Player, playerOrId: Player | PlayerId): boolean {
  try {
    const player = typeof playerOrId === 'string' ? room.getPlayerById(playerOrId) : playerOrId;
    return player.Id !== ai.Id && !AiLibrary.areTheyFriendly(ai, player, room.Info.gameMode);
  } catch {
    return false;
  }
}

export function findOption(options: string[] = [], ...keywords: string[]): string | undefined {
  const normalized = keywords.map(keyword => keyword.toLowerCase());
  return options.find(option => {
    const text = String(option).toLowerCase();
    return normalized.every(keyword => text.includes(keyword));
  });
}

export function pickPreferredOption(options: string[] = [], preferences: string[] = []): string | undefined {
  for (const preferred of preferences) {
    const option = options.find(candidate => String(candidate) === preferred);
    if (option !== undefined) {
      return option;
    }
  }
  return undefined;
}

export function getMaxCardPoint(player: Player): number {
  return getHandCards(player).reduce<number>((max, cardId) => Math.max(max, getCardPoint(cardId)), 0);
}

export function pickLowValueDropCards(room: Room, player: Player, count = 1): CardId[] {
  return getLowestValueCards(room, getDropableCards(room, player), count);
}

export function getCardName(cardId: CardId): string {
  try {
    return Sanguosha.getCardById(cardId).GeneralName;
  } catch {
    return '';
  }
}

export function hasCardName(cards: CardId[], generalName: string): boolean {
  return cards.some(cardId => getCardName(cardId) === generalName);
}

export function getLowestValueCards(room: Room, cards: CardId[], count = 1): CardId[] {
  return sortCardsByValue([...cards], room).slice(0, count);
}

export function getHighestValueCards(room: Room, cards: CardId[], count = 1): CardId[] {
  return sortCardsByValue([...cards], room).slice(-count);
}

export function safeCanUseActive(room: Room, ai: Player, skill: ActiveSkill): boolean {
  try {
    return skill.canUse(room, ai);
  } catch {
    return false;
  }
}

export function activeSkillUse(
  room: Room,
  ai: Player,
  skill: ActiveSkill,
  options: BuildSkillParamsOptions = {},
  beforeParams?: () => boolean,
): ClientEventFinder<GameEventIdentifiers.SkillUseEvent> | undefined {
  if (!safeCanUseActive(room, ai, skill)) {
    return undefined;
  }
  if (beforeParams && !beforeParams()) {
    return undefined;
  }
  const params = findSkillParams(room, ai, skill, options);
  if (!params) {
    return undefined;
  }
  return skillUseEventFromParams(ai, skill.Name, params);
}

export function activeSkillUseFromParams(
  ai: Player,
  skill: ActiveSkill,
  params: SkillParams,
): ClientEventFinder<GameEventIdentifiers.SkillUseEvent> {
  return skillUseEventFromParams(ai, skill.Name, params);
}

function skillUseEventFromParams(
  ai: Player,
  skillName: string,
  params: SkillParams,
): ClientEventFinder<GameEventIdentifiers.SkillUseEvent> {
  return {
    fromId: ai.Id,
    skillName,
    cardIds: params.cardIds.length > 0 ? params.cardIds : undefined,
    toIds: params.toIds.length > 0 ? params.toIds : undefined,
  };
}

export function triggerInvoke(
  ai: Player,
  skill: TriggerSkill,
): ClientEventFinder<GameEventIdentifiers.AskForSkillUseEvent> {
  return {
    fromId: ai.Id,
    invoke: skill.Name,
  };
}

export function triggerSkillUse(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  options?: BuildSkillParamsOptions,
): ClientEventFinder<GameEventIdentifiers.AskForSkillUseEvent> | undefined {
  if (!options) {
    return triggerInvoke(ai, skill);
  }
  const params = findSkillParams(room, ai, skill, options);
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

export function triggerSkillUseIf(
  condition: boolean,
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  options?: BuildSkillParamsOptions,
): ClientEventFinder<GameEventIdentifiers.AskForSkillUseEvent> | undefined {
  if (!condition) {
    return undefined;
  }
  return triggerSkillUse(room, ai, skill, options);
}

export function getHandCards(player: Player): CardId[] {
  return player.getCardIds(PlayerCardsArea.HandArea);
}

export function handCount(player: Player): number {
  return player.getCardIds(PlayerCardsArea.HandArea).length;
}

export function equipCount(player: Player): number {
  return player.getCardIds(PlayerCardsArea.EquipArea).length;
}

export function judgeCount(player: Player): number {
  return player.getCardIds(PlayerCardsArea.JudgeArea).length;
}

export function isWounded(player: Player): boolean {
  return player.Hp < player.MaxHp;
}

export function getMaxCardHoldSafe(room: Room, player: Player): number {
  try {
    return player.getMaxCardHold(room);
  } catch {
    return player.Hp;
  }
}

export function getDropableCards(room: Room, player: Player, cards: CardId[] = player.getPlayerCards()): CardId[] {
  return cards.filter(cardId => {
    try {
      return room.canDropCard(player.Id, cardId);
    } catch {
      return false;
    }
  });
}

export function hasCardInJudgeArea(player: Player, generalName: string): boolean {
  return player.getCardIds(PlayerCardsArea.JudgeArea).some(cardId => getCardName(cardId) === generalName);
}

export function hasCardInHand(player: Player, generalName: string): boolean {
  return player.getCardIds(PlayerCardsArea.HandArea).some(cardId => getCardName(cardId) === generalName);
}

export function getWoundedAllies(room: Room, ai: Player, includeSelf = true): Player[] {
  const players = [...(includeSelf ? [ai] : []), ...getFriends(room, ai)];
  return players.filter(player => isWounded(player)).sort((a, b) => a.Hp - b.Hp);
}

export function getCardSuit(cardId: CardId): CardSuit {
  try {
    return Sanguosha.getCardById(cardId).Suit;
  } catch {
    return 0;
  }
}

export function getCardBaseType(cardId: CardId): CardType {
  try {
    return Sanguosha.getCardById(cardId).BaseType;
  } catch {
    return 0;
  }
}

export function getCardPointValue(cardId: CardId): number {
  return getCardPoint(cardId);
}

export function cardValue(cardId: CardId): number {
  return AiLibrary.getCardValueofCard(cardId).value;
}

export function isCardRed(cardId: CardId): boolean {
  try {
    return Sanguosha.getCardById(cardId).isRed();
  } catch {
    return false;
  }
}

export function sortCardsAsc(room: Room, cards: CardId[]): CardId[] {
  return sortCardsByValue([...cards], room);
}

export function sortCardsDesc(room: Room, cards: CardId[]): CardId[] {
  return sortCardsByValue([...cards], room).reverse();
}

export function buildParamsFromSelection(
  room: Room,
  ai: Player,
  skill: ActiveSkill | TriggerSkill,
  cardIds: CardId[],
  toIds: PlayerId[],
): SkillParams | undefined {
  const params = { cardIds, toIds };
  try {
    if (!skill.cardFilter(room, ai, cardIds, toIds)) {
      return undefined;
    }
    if (!skill.targetFilter(room, ai, toIds, cardIds)) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return params;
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

export function pickJudgeReplacementCard(
  room: Room,
  ai: Player,
  skill: TriggerSkill,
  onEvent?: ServerEventFinder<GameEventIdentifiers>,
): CardId | undefined {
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
    const targetFriendly = target.Id === ai.Id || isFriendly(room, ai, target.Id);
    const trueGood = isJudgeTrueGoodForTarget(matcher);
    const currentResult = JudgeMatcher.onJudge(matcher, Sanguosha.getCardById(judgeCardId));
    const wantGood = targetFriendly;
    if ((currentResult === trueGood) === wantGood) {
      return undefined;
    }
    const candidates = sortCardsByValue(
      getPlayerAreaCards(ai, [PlayerCardsArea.HandArea, PlayerCardsArea.EquipArea]),
      room,
    );
    for (const cardId of candidates) {
      if (!isCardAvailableForSkillSafe(room, ai, skill, cardId)) {
        continue;
      }
      try {
        const result = JudgeMatcher.onJudge(matcher, Sanguosha.getCardById(cardId));
        if ((result === trueGood) === wantGood) {
          return cardId;
        }
      } catch {
        // ignore invalid card
      }
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function getPlayerAreaCards(player: Player, areas: PlayerCardsArea[]): CardId[] {
  const cards: CardId[] = [];
  for (const area of areas) {
    try {
      cards.push(...player.getCardIds(area));
    } catch {
      // ignore invalid area
    }
  }
  return cards;
}

function isCardAvailableForSkillSafe(room: Room, ai: Player, skill: TriggerSkill, cardId: CardId): boolean {
  try {
    return skill.isAvailableCard(ai.Id, room, cardId, [], [], undefined);
  } catch {
    return false;
  }
}

export function skillUseFromCards(
  ai: Player,
  skill: TriggerSkill,
  cardIds: CardId[] = [],
  toIds: PlayerId[] = [],
): ClientEventFinder<GameEventIdentifiers.AskForSkillUseEvent> {
  return {
    fromId: ai.Id,
    invoke: skill.Name,
    cardIds: cardIds.length > 0 ? cardIds : undefined,
    toIds: toIds.length > 0 ? toIds : undefined,
  } as ClientEventFinder<GameEventIdentifiers.AskForSkillUseEvent>;
}
