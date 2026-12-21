import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  getHandCards,
  getWoundedAllies,
} from 'core/ai/skills/characters/common/character_helpers';
import { findSubsetsWithPointSum } from 'core/ai/skills/generic/ai_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class ZiYuanSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const friends = getWoundedAllies(room, ai, false);
    const handCards = getHandCards(ai);
    const subsets = findSubsetsWithPointSum(room, ai, handCards, 13, { prefer: 'fewest' });
    for (const cardIds of subsets) {
      for (const target of friends) {
        try {
          if (
            skill.cardFilter(room, ai, cardIds, [target.Id]) &&
            skill.isAvailableTarget(ai.Id, room, target.Id, cardIds, []) &&
            skill.targetFilter(room, ai, [target.Id], cardIds)
          ) {
            return activeSkillUseFromParams(ai, skill, { cardIds, toIds: [target.Id] });
          }
        } catch {
          // try next pair
        }
      }
    }
    return undefined;
  }
}
