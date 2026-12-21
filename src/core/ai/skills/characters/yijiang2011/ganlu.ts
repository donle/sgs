import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  equipCount,
  getEnemies,
  getFriends,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class GanLuSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const firstCandidates = [ai, ...getFriends(room, ai).sort((a, b) => equipCount(a) - equipCount(b))].filter(
      (player, index, array) => array.findIndex(p => p.Id === player.Id) === index,
    );
    const secondCandidates = getEnemies(room, ai).sort((a, b) => equipCount(b) - equipCount(a));
    for (const first of firstCandidates) {
      for (const second of secondCandidates) {
        if (first.Id === second.Id || equipCount(second) <= equipCount(first)) {
          continue;
        }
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
