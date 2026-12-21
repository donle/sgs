import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  getMaxCardPoint,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class SongShuSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (getMaxCardPoint(ai) < 10) {
      return undefined;
    }
    const enemies = getEnemies(room, ai)
      .filter(enemy => handCount(enemy) > 0)
      .sort((a, b) => handCount(a) - handCount(b));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
