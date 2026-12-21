import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  handCount,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class TuXiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { drawAmount?: number } | undefined;
    const drawAmount = Math.max(1, Math.min(2, event?.drawAmount || 2));
    const targets = getEnemies(room, ai).filter(player => handCount(player) > 0);
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => targets,
      minTargets: 1,
      maxTargets: drawAmount,
      ignoreCards: true,
    });
  }
}
