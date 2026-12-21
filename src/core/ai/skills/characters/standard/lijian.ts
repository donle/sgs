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

export class LiJianSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const targets = getEnemies(room, ai)
      .filter(player => player.Gender === CharacterGender.Male)
      .sort((a, b) => handCount(a) - handCount(b));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => targets,
      minTargets: 2,
      maxTargets: 2,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
