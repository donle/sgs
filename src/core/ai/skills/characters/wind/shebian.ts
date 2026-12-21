import {
  CharacterTriggerSkillTrigger,
  equipCount,
  getEnemies,
  getFriends,
  judgeCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class SheBianSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const fieldCount = (player: Player) => equipCount(player) + judgeCount(player);
    const enemies = getEnemies(room, ai)
      .filter(player => fieldCount(player) > 0)
      .sort((a, b) => fieldCount(b) - fieldCount(a));
    const recipients = [...getFriends(room, ai), ai];
    for (const source of enemies) {
      for (const recipient of recipients) {
        if (source.Id === recipient.Id) {
          continue;
        }
        try {
          if (
            skill.isAvailableTarget(ai.Id, room, source.Id, [], [], undefined) &&
            skill.isAvailableTarget(ai.Id, room, recipient.Id, [], [source.Id], undefined) &&
            skill.cardFilter(room, ai, [], [source.Id, recipient.Id], undefined) &&
            skill.targetFilter(room, ai, [source.Id, recipient.Id], [], undefined)
          ) {
            return {
              fromId: ai.Id,
              invoke: skill.Name,
              toIds: [source.Id, recipient.Id],
            };
          }
        } catch {
          // try next pair
        }
      }
    }
    return undefined;
  }
}
