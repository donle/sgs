import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  getEnemies,
  getFriends,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class AnXuSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const friends = getFriends(room, ai).sort((a, b) => handCount(a) - handCount(b));
    const enemies = getEnemies(room, ai)
      .filter(player => handCount(player) > 0)
      .sort((a, b) => handCount(b) - handCount(a));
    for (const first of friends) {
      for (const second of enemies) {
        try {
          if (
            skill.isAvailableTarget(ai.Id, room, first.Id, [], []) &&
            skill.isAvailableTarget(ai.Id, room, second.Id, [], [first.Id]) &&
            skill.cardFilter(room, ai, [], [first.Id, second.Id]) &&
            skill.targetFilter(room, ai, [first.Id, second.Id], [])
          ) {
            return activeSkillUseFromParams(ai, skill, { cardIds: [], toIds: [first.Id, second.Id] });
          }
        } catch {
          // try next pair
        }
      }
    }
    return undefined;
  }
}
