import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  getFriends,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class FenChengSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const enemies = getEnemies(room, ai);
    const friends = getFriends(room, ai);
    if (enemies.length > 0 && (enemies.length > friends.length || enemies.some(enemy => enemy.Hp <= 2))) {
      return activeSkillUse(room, ai, skill, { ignoreCards: true, ignoreTargets: true });
    }
    return undefined;
  }
}
