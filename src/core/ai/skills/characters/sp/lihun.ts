import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import { CharacterGender } from 'core/characters/character';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class LihunSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const enemies = getEnemies(room, ai)
      .filter(player => player.Gender === CharacterGender.Male)
      .sort((a, b) => handCount(b) - b.Hp - (handCount(a) - a.Hp));
    if (enemies.length === 0) {
      return undefined;
    }
    const target = enemies[0];
    if (ai.isFaceUp() && handCount(target) - target.Hp < 2) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, {
      targetMode: () => [target],
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
