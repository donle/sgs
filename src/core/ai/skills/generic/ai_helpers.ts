import { AiLibrary } from 'core/ai/ai_lib';
import { CardColor, CardId } from 'core/cards/libs/card_props';
import { CharacterGender } from 'core/characters/character';
import type {
  ClientEventFinder,
  GameEventIdentifiers,
  ServerEventFinder,
} from 'core/event/event';
import { Sanguosha } from 'core/game/engine';
import type { Player } from 'core/player/player';
import { PlayerCardsArea, PlayerId } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import type { Skill } from 'core/skills/skill';

export type TargetMode =
  | 'enemy'
  | 'weak-enemy'
  | 'low-hp-enemy'
  | 'richest-enemy'
  | 'equip-enemy'
  | 'male-enemy'
  | 'male-friend-or-self'
  | 'chained-enemy'
  | 'friend'
  | 'friend-or-self'
  | 'wounded-friend'
  | 'wounded-friend-or-self'
  | 'self'
  | 'any'
  | ((room: Room, ai: Player, skill: Skill) => Player[]);

export interface TargetCountOverride {
  minTargets?: number;
  maxTargets?: number;
  preferMinTargets?: boolean;
}

export interface BuildSkillParamsOptions extends TargetCountOverride {
  containerCard?: CardId;
  targetMode?: TargetMode;
  maxCards?: number;
  ignoreTargets?: boolean;
  ignoreCards?: boolean;
  cardFilter?: (cardId: CardId, room: Room, ai: Player, skill: Skill) => boolean;
  cardSort?: (a: CardId, b: CardId, room: Room, ai: Player, skill: Skill) => number;
  minCardCount?: number;
  maxCardCount?: number;
  /** by default whole hand/equip collections are also tried for "all cards" skills */
  tryWholeAreas?: boolean;
}

export interface SkillParams {
  cardIds: CardId[];
  toIds: PlayerId[];
}

export interface SkillUseParams {
  cardIds?: CardId[];
  toIds?: PlayerId[];
}

function safeCall<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function isFriendly(room: Room, a: Player, b: Player): boolean {
  return AiLibrary.areTheyFriendly(a, b, room.Info.gameMode);
}

export function sortCardsByValue(cards: CardId[], room?: Room, ai?: Player, skill?: Skill, sort?: BuildSkillParamsOptions['cardSort']): CardId[] {
  const copy = [...cards];
  if (sort) {
    return copy.sort((a, b) => sort(a, b, room!, ai!, skill!));
  }
  return AiLibrary.sortCardbyValue(copy, false);
}

export function getCardPoint(cardId: CardId): number {
  return safeCall(() => Sanguosha.getCardById(cardId).CardNumber, 0);
}

export function getCardColor(cardId: CardId): CardColor {
  return safeCall(() => Sanguosha.getCardById(cardId).Color, CardColor.None);
}

export function getTargetCandidates(room: Room, ai: Player, mode: TargetMode, skill: Skill): Player[] {
  if (typeof mode === 'function') {
    return mode(room, ai, skill);
  }

  const friends = AiLibrary.sortFriendsFromWeakToStrong(room, ai);
  const enemies = AiLibrary.sortEnemiesByRole(room, ai);

  const unique = (players: Player[]) => {
    const seen = new Set<PlayerId>();
    return players.filter(player => {
      if (seen.has(player.Id) || player.Dead) {
        return false;
      }
      seen.add(player.Id);
      return true;
    });
  };

  switch (mode) {
    case 'enemy':
    case 'weak-enemy':
      return unique(enemies);
    case 'low-hp-enemy':
      return unique([...enemies].sort((a, b) => a.Hp - b.Hp || a.getCardIds().length - b.getCardIds().length));
    case 'richest-enemy':
      return unique(
        [...enemies].sort(
          (a, b) =>
            b.getCardIds(PlayerCardsArea.HandArea).length - a.getCardIds(PlayerCardsArea.HandArea).length,
        ),
      );
    case 'equip-enemy':
      return unique(
        [...enemies].sort(
          (a, b) =>
            b.getCardIds(PlayerCardsArea.EquipArea).length - a.getCardIds(PlayerCardsArea.EquipArea).length,
        ),
      );
    case 'male-enemy':
      return unique(enemies.filter(player => player.Gender === CharacterGender.Male));
    case 'male-friend-or-self':
      return unique([ai, ...friends].filter(player => player.Gender === CharacterGender.Male));
    case 'chained-enemy':
      return unique(enemies.filter(player => player.ChainLocked));
    case 'friend':
      return unique(friends);
    case 'friend-or-self':
      return unique([ai, ...friends]);
    case 'wounded-friend':
      return unique(friends.filter(player => player.Hp < player.MaxHp).sort((a, b) => a.Hp - b.Hp));
    case 'wounded-friend-or-self':
      return unique(
        [ai, ...friends]
          .filter(player => player.Hp < player.MaxHp)
          .sort((a, b) => a.Hp - b.Hp || (a.Id === ai.Id ? -1 : b.Id === ai.Id ? 1 : 0)),
      );
    case 'self':
      return [ai];
    case 'any':
    default:
      return unique(room.AlivePlayers);
  }
}

export function getNumberOfTargets(skill: Skill): { min: number; max: number } | undefined {
  const numberOfTargets = safeCall(() => {
    const value = (skill as any).numberOfTargets ? (skill as any).numberOfTargets() : 0;
    if (Array.isArray(value)) {
      if (value.length >= 2) {
        return { min: value[0] ?? 0, max: value[1] ?? value[0] ?? 0 };
      }
      if (value.length === 1) {
        return { min: value[0], max: value[0] };
      }
      return undefined;
    }
    if (typeof value === 'number') {
      return { min: value, max: value };
    }
    return undefined;
  }, undefined as { min: number; max: number } | undefined);

  return numberOfTargets;
}

export function getCardCandidates(room: Room, ai: Player, skill: Skill): CardId[] {
  const areas = safeCall(
    () =>
      (skill as any).availableCardAreas
        ? ((skill as any).availableCardAreas() as PlayerCardsArea[])
        : [PlayerCardsArea.HandArea, PlayerCardsArea.EquipArea],
    [PlayerCardsArea.HandArea, PlayerCardsArea.EquipArea] as PlayerCardsArea[],
  );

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

function getAreaCardsForWholeTrial(room: Room, ai: Player, skill: Skill): CardId[][] {
  const areas = safeCall(
    () =>
      (skill as any).availableCardAreas
        ? ((skill as any).availableCardAreas() as PlayerCardsArea[])
        : [PlayerCardsArea.HandArea, PlayerCardsArea.EquipArea],
    [PlayerCardsArea.HandArea, PlayerCardsArea.EquipArea] as PlayerCardsArea[],
  );

  const result: CardId[][] = [];
  for (const area of areas || []) {
    if (area === PlayerCardsArea.OutsideArea) {
      for (const outsideCards of Object.values(ai.getOutsideAreaCards())) {
        if (outsideCards.length > 0) {
          result.push([...(outsideCards as CardId[])]);
        }
      }
    } else {
      const cards = ai.getCardIds(area);
      if (cards.length > 0) {
        result.push([...cards]);
      }
    }
  }
  const all = ai.getPlayerCards();
  if (all.length > 0) {
    result.push([...all]);
  }

  return result;
}

function validateCardSequence(
  room: Room,
  ai: Player,
  skill: Skill,
  cards: CardId[],
  containerCard?: CardId,
): boolean {
  const selected: CardId[] = [];
  for (const cardId of cards) {
    if (
      !safeCall(
        () =>
          (skill as any).isAvailableCard(ai.Id, room, cardId, selected, [], containerCard),
        false,
      )
    ) {
      return false;
    }
    selected.push(cardId);
  }

  return safeCall(() => (skill as any).cardFilter(room, ai, cards, [], containerCard), false);
}

function findTargetsForCards(
  room: Room,
  ai: Player,
  skill: Skill,
  cards: CardId[],
  containerCard: CardId | undefined,
  targetMode: TargetMode,
  minTargets: number,
  maxTargets: number,
  preferMinTargets: boolean,
): PlayerId[] | undefined {
  const candidates = getTargetCandidates(room, ai, targetMode, skill).filter(
    player => player.Id !== ai.Id || targetMode === 'self' || targetMode === 'friend-or-self' || targetMode === 'wounded-friend-or-self' || targetMode === 'any' || targetMode === 'male-friend-or-self' || typeof targetMode === 'function',
  );

  if (maxTargets <= 0) {
    const valid =
      safeCall(() => (skill as any).targetFilter(room, ai, [], cards, containerCard), true) &&
      safeCall(() => (skill as any).cardFilter(room, ai, cards, [], containerCard), true);
    return valid ? [] : undefined;
  }

  const counts: number[] = [];
  if (preferMinTargets) {
    for (let i = minTargets; i <= maxTargets; i++) {
      counts.push(i);
    }
  } else {
    for (let i = maxTargets; i >= minTargets; i--) {
      counts.push(i);
    }
  }

  for (const count of counts) {
    if (count <= 0) {
      const valid =
        safeCall(() => (skill as any).targetFilter(room, ai, [], cards, containerCard), true) &&
        safeCall(() => (skill as any).cardFilter(room, ai, cards, [], containerCard), true);
      if (valid) {
        return [];
      }
      continue;
    }

    if (candidates.length < count) {
      continue;
    }

    let found: PlayerId[] | undefined;
    const picked: PlayerId[] = [];

    const dfs = (startIndex: number) => {
      if (found) {
        return;
      }
      if (picked.length === count) {
        if (
          safeCall(() => (skill as any).targetFilter(room, ai, picked, cards, containerCard), false) &&
          safeCall(() => (skill as any).cardFilter(room, ai, cards, picked, containerCard), false)
        ) {
          found = [...picked];
        }
        return;
      }

      for (let i = startIndex; i < candidates.length; i++) {
        const target = candidates[i];
        const canPick = safeCall(
          () =>
            (skill as any).isAvailableTarget(
              ai.Id,
              room,
              target.Id,
              cards,
              picked,
              containerCard,
            ),
          false,
        );
        if (!canPick) {
          continue;
        }
        picked.push(target.Id);
        dfs(i + 1);
        picked.pop();
        if (found) {
          return;
        }
      }
    };

    dfs(0);
    if (found) {
      return found;
    }
  }

  return undefined;
}

export function findSkillParams(
  room: Room,
  ai: Player,
  skill: Skill,
  options: BuildSkillParamsOptions = {},
): SkillParams | undefined {
  const numberOfTargets = getNumberOfTargets(skill);
  let minTargets =
    options.minTargets !== undefined
      ? options.minTargets
      : numberOfTargets
      ? numberOfTargets.min
      : 0;
  let maxTargets =
    options.maxTargets !== undefined
      ? options.maxTargets
      : numberOfTargets
      ? numberOfTargets.max
      : minTargets;

  if (options.ignoreTargets) {
    minTargets = 0;
    maxTargets = 0;
  }
  maxTargets = Math.min(Math.max(0, maxTargets), 6);
  minTargets = Math.min(Math.max(0, minTargets), maxTargets);

  const targetMode = options.targetMode || 'enemy';
  const preferMinTargets = options.preferMinTargets === true;

  if (options.ignoreCards) {
    const toIds = findTargetsForCards(
      room,
      ai,
      skill,
      [],
      options.containerCard,
      targetMode,
      minTargets,
      maxTargets,
      preferMinTargets,
    );
    if (toIds === undefined) {
      return undefined;
    }
    const valid = safeCall(
      () => (skill as any).cardFilter(room, ai, [], toIds, options.containerCard),
      false,
    );
    return valid ? { cardIds: [], toIds } : undefined;
  }

  const allCandidates = getCardCandidates(room, ai, skill);
  const filteredCandidates = options.cardFilter
    ? allCandidates.filter(cardId => options.cardFilter!(cardId, room, ai, skill))
    : allCandidates;
  const candidates = sortCardsByValue(filteredCandidates, room, ai, skill, options.cardSort);

  const maxCards = Math.max(
    0,
    Math.min(
      options.maxCards !== undefined ? options.maxCards : options.maxCardCount !== undefined ? options.maxCardCount : 3,
      candidates.length,
    ),
  );
  const minCards = Math.max(0, options.minCardCount ?? 0);

  const tryCards = (cards: CardId[]): SkillParams | undefined => {
    if (cards.length < minCards) {
      return undefined;
    }
    if (!validateCardSequence(room, ai, skill, cards, options.containerCard)) {
      return undefined;
    }
    const toIds = findTargetsForCards(
      room,
      ai,
      skill,
      cards,
      options.containerCard,
      targetMode,
      minTargets,
      maxTargets,
      preferMinTargets,
    );
    if (toIds === undefined) {
      return undefined;
    }
    return { cardIds: cards, toIds };
  };

  // Empty card set first (most zero-cost skills)
  if (minCards === 0) {
    const emptyResult = tryCards([]);
    if (emptyResult) {
      return emptyResult;
    }
  }

  // Ordered card combinations (card order can matter for some skills, e.g. qingce)
  for (let length = Math.max(1, minCards); length <= maxCards; length++) {
    let found: SkillParams | undefined;
    const picked: CardId[] = [];

    const dfs = (startIndex: number) => {
      if (found) {
        return;
      }
      if (picked.length === length) {
        const result = tryCards([...picked]);
        if (result) {
          found = result;
        }
        return;
      }

      for (let i = startIndex; i < candidates.length; i++) {
        const cardId = candidates[i];
        if (picked.includes(cardId)) {
          continue;
        }
        const canPick = safeCall(
          () =>
            (skill as any).isAvailableCard(
              ai.Id,
              room,
              cardId,
              picked,
              [],
              options.containerCard,
            ),
          false,
        );
        if (!canPick) {
          continue;
        }
        picked.push(cardId);
        dfs(i + 1);
        picked.pop();
        if (found) {
          return;
        }
      }
    };

    dfs(0);
    if (found) {
      return found;
    }
  }

  // "Use all hand/equipment" skills can exceed the normal search depth
  if (options.tryWholeAreas !== false) {
    const wholeAreaCandidates = getAreaCardsForWholeTrial(room, ai, skill)
      .map(cards => sortCardsByValue(cards, room, ai, skill, options.cardSort))
      .filter(cards => cards.length > maxCards || cards.some(card => !candidates.includes(card)));
    for (const cards of wholeAreaCandidates) {
      const result = tryCards(cards);
      if (result) {
        return result;
      }
    }
  }

  return undefined;
}

export function findCardSkillTargets(
  room: Room,
  ai: Player,
  skill: Skill,
  cardId: CardId,
  options: BuildSkillParamsOptions = {},
): PlayerId[] | undefined {
  const numberOfTargets = getNumberOfTargets(skill);
  let minTargets =
    options.minTargets !== undefined
      ? options.minTargets
      : numberOfTargets
      ? numberOfTargets.min
      : 0;
  let maxTargets =
    options.maxTargets !== undefined
      ? options.maxTargets
      : numberOfTargets
      ? numberOfTargets.max
      : minTargets;
  if (options.ignoreTargets) {
    minTargets = 0;
    maxTargets = 0;
  }
  maxTargets = Math.min(Math.max(0, maxTargets), 6);
  minTargets = Math.min(Math.max(0, minTargets), maxTargets);

  const targetMode = options.targetMode || 'enemy';
  const candidates = getTargetCandidates(room, ai, targetMode, skill);

  if (maxTargets <= 0) {
    const valid = safeCall(() => (skill as any).targetFilter(room, ai, [], [], cardId), true);
    return valid ? [] : undefined;
  }

  const counts: number[] = [];
  if (options.preferMinTargets) {
    for (let i = minTargets; i <= maxTargets; i++) {
      counts.push(i);
    }
  } else {
    for (let i = maxTargets; i >= minTargets; i--) {
      counts.push(i);
    }
  }

  for (const count of counts) {
    if (count <= 0) {
      const valid = safeCall(() => (skill as any).targetFilter(room, ai, [], [], cardId), true);
      if (valid) {
        return [];
      }
      continue;
    }
    if (candidates.length < count) {
      continue;
    }

    let found: PlayerId[] | undefined;
    const picked: PlayerId[] = [];
    const dfs = (startIndex: number) => {
      if (found) {
        return;
      }
      if (picked.length === count) {
        if (safeCall(() => (skill as any).targetFilter(room, ai, picked, [], cardId), false)) {
          found = [...picked];
        }
        return;
      }
      for (let i = startIndex; i < candidates.length; i++) {
        const target = candidates[i];
        if (
          safeCall(
            () =>
              (skill as any).isAvailableTarget(ai.Id, room, target.Id, [], picked, cardId),
            false,
          )
        ) {
          picked.push(target.Id);
          dfs(i + 1);
          picked.pop();
          if (found) {
            return;
          }
        }
      }
    };
    dfs(0);
    if (found) {
      return found;
    }
  }

  return undefined;
}

export function findSubsetsWithPointSum(
  room: Room,
  ai: Player,
  cards: CardId[],
  targetSum: number,
  options: { prefer?: 'fewest' | 'most'; maxResults?: number } = {},
): CardId[][] {
  const usable = cards.filter(cardId => getCardPoint(cardId) > 0);
  const results: CardId[][] = [];
  const picked: CardId[] = [];
  const preferFewest = options.prefer !== 'most';

  const dfs = (index: number, sum: number) => {
    if (sum === targetSum) {
      results.push([...picked]);
      return;
    }
    if (sum > targetSum || index >= usable.length) {
      return;
    }
    for (let i = index; i < usable.length; i++) {
      const cardId = usable[i];
      const point = getCardPoint(cardId);
      if (sum + point > targetSum) {
        continue;
      }
      picked.push(cardId);
      dfs(i + 1, sum + point);
      picked.pop();
    }
  };
  dfs(0, 0);

  results.sort((a, b) => {
    if (a.length !== b.length) {
      return preferFewest ? a.length - b.length : b.length - a.length;
    }
    const valueA = a.reduce((sum: number, cardId) => sum + AiLibrary.getCardValueofCard(cardId).value, 0);
    const valueB = b.reduce((sum: number, cardId) => sum + AiLibrary.getCardValueofCard(cardId).value, 0);
    return valueA - valueB;
  });

  return results.slice(0, options.maxResults ?? 10);
}

export function toSkillUseEvent(ai: Player, params: SkillParams, skillName: string): ClientEventFinder<GameEventIdentifiers.SkillUseEvent> {
  return {
    fromId: ai.Id,
    skillName,
    cardIds: params.cardIds.length > 0 ? params.cardIds : undefined,
    toIds: params.toIds.length > 0 ? params.toIds : undefined,
  };
}

export function toSkillUseEventWithEmptyCards(ai: Player, params: SkillParams, skillName: string): ClientEventFinder<GameEventIdentifiers.SkillUseEvent> {
  // Some skills use `if (event.cardIds)` as an option discriminator and explicitly need an array.
  const result: ClientEventFinder<GameEventIdentifiers.SkillUseEvent> = {
    fromId: ai.Id,
    skillName,
  };
  if (params.cardIds.length > 0) {
    result.cardIds = params.cardIds;
  }
  if (params.toIds.length > 0) {
    result.toIds = params.toIds;
  }
  return result;
}

export type GenericAskChoosingOptions = ServerEventFinder<GameEventIdentifiers.AskForChoosingOptionsEvent>;
export type GenericAskChoosingPlayer = ServerEventFinder<GameEventIdentifiers.AskForChoosingPlayerEvent>;
