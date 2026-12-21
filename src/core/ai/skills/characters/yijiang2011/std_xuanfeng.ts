import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  handCount,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class StdXuanFengSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const enemies = getEnemies(room, ai)
      .filter(enemy => enemy.getPlayerCards().length > 0)
      .sort((a, b) => handCount(b) - handCount(a));
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: 2,
      ignoreCards: true,
    });
  }
}
