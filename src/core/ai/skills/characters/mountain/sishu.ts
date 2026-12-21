import {
  CharacterTriggerSkillTrigger,
  getFriends,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class SiShuSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const targets = [ai, ...getFriends(room, ai)].filter(
      (player, index, array) => array.findIndex(p => p.Id === player.Id) === index,
    );
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => targets,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
