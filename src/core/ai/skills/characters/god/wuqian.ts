import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class WuQianSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    return activeSkillUse(room, ai, skill, {
      targetMode: () => getEnemies(room, ai),
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
