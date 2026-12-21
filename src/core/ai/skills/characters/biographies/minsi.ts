import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  getDropableCards,
} from 'core/ai/skills/characters/common/character_helpers';
import { findSubsetsWithPointSum } from 'core/ai/skills/generic/ai_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class MinSiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const subsets = findSubsetsWithPointSum(room, ai, ai.getPlayerCards(), 13, { prefer: 'most' });
    for (const subset of subsets) {
      const cards = subset.filter(cardId => getDropableCards(room, ai).includes(cardId));
      if (cards.length !== subset.length) {
        continue;
      }
      try {
        if (skill.cardFilter(room, ai, cards, [])) {
          return activeSkillUseFromParams(ai, skill, { cardIds: cards, toIds: [] });
        }
      } catch {
        // try next subset
      }
    }
    return undefined;
  }
}
