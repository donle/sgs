import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class ZhanHuoSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const enemies = getEnemies(room, ai).sort((a, b) => Number(b.ChainLocked) - Number(a.ChainLocked) || a.Hp - b.Hp);
    return activeSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: 5,
      ignoreCards: true,
    });
  }
}
