import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  getEnemies,
  getFriends,
  getHandCards,
  getMaxCardHoldSafe,
  handCount,
  isWounded,
  sortCardsAsc,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class RendeSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const handCards = getHandCards(ai);
    if (handCards.length === 0) {
      return undefined;
    }
    const canTriggerVirtualBasic = handCards.length >= 2 && (isWounded(ai) || getEnemies(room, ai).length > 0);
    const hasExcessCards = handCards.length > getMaxCardHoldSafe(room, ai);
    if (!canTriggerVirtualBasic && !hasExcessCards) {
      return undefined;
    }
    const targets = getFriends(room, ai)
      .filter(player => {
        try {
          return skill.isAvailableTarget(ai.Id, room, player.Id, [], [], undefined);
        } catch {
          return false;
        }
      })
      .sort((a, b) => handCount(a) - handCount(b));
    if (targets.length === 0) {
      return undefined;
    }
    const target = targets[0];
    const candidates = sortCardsAsc(room, handCards);
    const count = Math.min(canTriggerVirtualBasic ? 2 : 1, candidates.length);
    const cards = candidates.slice(0, count);
    try {
      if (!skill.cardFilter(room, ai, cards, [target.Id]) || !skill.targetFilter(room, ai, [target.Id], cards)) {
        return undefined;
      }
    } catch {
      return undefined;
    }
    return activeSkillUseFromParams(ai, skill, { cardIds: cards, toIds: [target.Id] });
  }
}
