import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class WeiKuiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (ai.Hp <= 1) {
      return undefined;
    }
    const enemies = getEnemies(room, ai)
      .filter(enemy => handCount(enemy) > 0)
      .sort((a, b) => a.Hp - b.Hp);
    return activeSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
