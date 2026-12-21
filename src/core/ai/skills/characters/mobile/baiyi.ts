import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  equipCount,
  getEnemies,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class BaiYiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (!ai.isInjured()) {
      return undefined;
    }
    const enemies = getEnemies(room, ai).sort((a, b) => equipCount(b) - equipCount(a) || a.Hp - b.Hp);
    if (enemies.length < 2) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 2,
      maxTargets: 2,
      ignoreCards: true,
    });
  }
}
