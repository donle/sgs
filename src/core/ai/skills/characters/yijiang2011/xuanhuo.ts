import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  getFriends,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class XuanHuoSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const friends = getFriends(room, ai);
    const enemies = getEnemies(room, ai);
    const candidates = [...friends.slice(0, 1), ...enemies.slice(0, 1), ...friends.slice(1), ...enemies.slice(1)];
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 2,
      maxTargets: 2,
      minCardCount: 2,
      maxCards: 2,
    });
  }
}
