import {
  CharacterTriggerSkillTrigger,
  getFriends,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class LianYingSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    let limit = 1;
    try {
      limit = room.getFlag<number>(ai.Id, skill.Name) || 1;
    } catch {
      limit = 1;
    }
    return triggerSkillUse(room, ai, skill, {
      targetMode: () =>
        [ai, ...getFriends(room, ai)].filter(
          (player, index, array) => array.findIndex(p => p.Id === player.Id) === index,
        ),
      minTargets: 1,
      maxTargets: Math.min(5, Math.max(1, limit)),
      ignoreCards: true,
    });
  }
}
