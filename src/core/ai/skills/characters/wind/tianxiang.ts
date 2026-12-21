import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class TianXiangSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const enemies = getEnemies(room, ai).sort((a, b) => a.Hp - b.Hp);
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
