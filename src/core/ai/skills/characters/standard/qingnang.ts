import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  cardValue,
  getWoundedAllies,
  isCardRed,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class QingNangSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    return activeSkillUse(room, ai, skill, {
      targetMode: () => getWoundedAllies(room, ai, true),
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
      cardSort: (a, b) => {
        const aRed = isCardRed(a) ? 0 : 1;
        const bRed = isCardRed(b) ? 0 : 1;
        return aRed !== bRed ? aRed - bRed : cardValue(a) - cardValue(b);
      },
    });
  }
}
