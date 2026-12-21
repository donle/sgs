import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getFriends,
  isWounded,
} from 'core/ai/skills/characters/common/character_helpers';
import { CharacterGender } from 'core/characters/character';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class JieYinSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const candidates = getFriends(room, ai)
      .filter(player => player.Id !== ai.Id && player.Gender === CharacterGender.Male)
      .sort((a, b) => {
        const aWounded = isWounded(a) ? 0 : 1;
        const bWounded = isWounded(b) ? 0 : 1;
        if (aWounded !== bWounded) {
          return aWounded - bWounded;
        }
        return isWounded(ai) ? b.Hp - a.Hp : a.Hp - b.Hp;
      });
    return activeSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
