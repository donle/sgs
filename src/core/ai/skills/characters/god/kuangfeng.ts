import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class KuangFengSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const enemies = getEnemies(room, ai).sort((a, b) => Number(b.ChainLocked) - Number(a.ChainLocked) || a.Hp - b.Hp);
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
