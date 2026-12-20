import { AiLibrary } from 'core/ai/ai_lib';
import type { ViewAsSkillTrigger } from 'core/ai/ai_skill_trigger';
import { CardMatcher } from 'core/cards/libs/card_matcher';
import type { CardId } from 'core/cards/libs/card_props';
import type { GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { PlayerId } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import type { ViewAsSkill } from 'core/skills/skill';
import { BaseSkillTrigger } from './base_trigger';

export class ViewAsSkillTriggerClass extends BaseSkillTrigger {
  /**
   * Return every reasonable ordered card combination that can be used for a
   * ViewAsSkill. Supports zero-card skills (e.g. JiJiu), one-card skills and
   * multi-card skills such as ZhangBaSheMao/FuHun/LuanJi.
   */
  public static createViewAsPossibilities(
    room: Room,
    ai: Player,
    cards: CardId[],
    skill: ViewAsSkill,
    viewAs: CardMatcher | undefined,
    targets: PlayerId[],
  ): CardId[][] {
    const sortedCards = AiLibrary.sortCardbyValue([...cards], false);
    const results: CardId[][] = [];
    const maxCombinationSize = Math.min(3, sortedCards.length);

    try {
      if (skill.cardFilter(room, ai, [], targets)) {
        results.push([]);
      }
    } catch {
      // ignore
    }

    const validateSequence = (sequence: CardId[]): boolean => {
      const picked: CardId[] = [];
      for (const cardId of sequence) {
        try {
          if (!skill.isAvailableCard(room, ai, cardId, picked, undefined, viewAs)) {
            return false;
          }
        } catch {
          return false;
        }
        picked.push(cardId);
      }
      try {
        return skill.cardFilter(room, ai, sequence, targets);
      } catch {
        return false;
      }
    };

    for (let length = 1; length <= maxCombinationSize; length++) {
      const picked: CardId[] = [];
      const dfs = (startIndex: number) => {
        if (picked.length === length) {
          if (validateSequence(picked)) {
            results.push([...picked]);
          }
          return;
        }
        for (let i = startIndex; i < sortedCards.length; i++) {
          const cardId = sortedCards[i];
          if (picked.includes(cardId)) {
            continue;
          }
          // Prune early: each added card must be legal with the current prefix.
          const prefix = [...picked, cardId];
          if (!validateSequence(prefix)) {
            // For multi-card skills, cardFilter requires the final count, so check
            // only isAvailableCard on the prefix here.
            let prefixValid = true;
            const tempPicked: CardId[] = [];
            for (const c of prefix) {
              try {
                if (!skill.isAvailableCard(room, ai, c, tempPicked, undefined, viewAs)) {
                  prefixValid = false;
                  break;
                }
              } catch {
                prefixValid = false;
                break;
              }
              tempPicked.push(c);
            }
            if (!prefixValid) {
              continue;
            }
          }
          picked.push(cardId);
          dfs(i + 1);
          picked.pop();
          if (results.length >= 12) {
            return;
          }
        }
      };
      dfs(0);
      if (results.length >= 12) {
        break;
      }
    }

    // Whole-area fallback for skills requiring all hand cards (if any)
    if (results.length === 0 && sortedCards.length > maxCombinationSize && sortedCards.length <= 12) {
      if (validateSequence(sortedCards)) {
        results.push(sortedCards);
      }
    }

    return results;
  }

  public static createViewAsPossibilties(
    room: Room,
    ai: Player,
    cards: CardId[],
    skill: ViewAsSkill,
    viewAs: CardMatcher | undefined,
    targets: PlayerId[],
  ): CardId[] | undefined {
    const possibilities = ViewAsSkillTriggerClass.createViewAsPossibilities(room, ai, cards, skill, viewAs, targets);
    return possibilities.length > 0 ? possibilities[0] : undefined;
  }

  public static readonly skillTrigger: ViewAsSkillTrigger<
    GameEventIdentifiers.AskForCardUseEvent | GameEventIdentifiers.AskForCardResponseEvent
  > = (
    room: Room,
    ai: Player,
    skill: ViewAsSkill,
    onEvent: ServerEventFinder<GameEventIdentifiers.AskForCardUseEvent | GameEventIdentifiers.AskForCardResponseEvent>,
  ) => {
    if (!skill.canUse(room, ai, onEvent)) {
      return;
    }

    const cards = skill.availableCardAreas().reduce<CardId[]>((savedCards, area) => {
      savedCards.push(...ai.getCardIds(area));

      return savedCards;
    }, []);

    const cardMacter = new CardMatcher(onEvent.cardMatcher);
    const viewAsCards = ViewAsSkillTriggerClass.createViewAsPossibilties(
      room,
      ai,
      AiLibrary.sortCardbyValue(cards, false),
      skill,
      cardMacter,
      (onEvent as ServerEventFinder<GameEventIdentifiers.AskForCardUseEvent>).scopedTargets || [],
    );

    return viewAsCards ? skill.viewAs(viewAsCards, ai) : undefined;
  };
}
