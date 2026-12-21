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

export class QuJiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (ai.LostHp <= 0) {
      return undefined;
    }
    const targets = getWoundedAllies(room, ai, true);
    if (targets.length === 0) {
      return undefined;
    }
    const dropable = ai.getPlayerCards().filter(cardId => {
      try {
        return room.canDropCard(ai.Id, cardId);
      } catch {
        return false;
      }
    });
    if (dropable.length < ai.LostHp) {
      return undefined;
    }
    if (ai.Hp <= 1 && dropable.filter(isCardRed).length < ai.LostHp) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, {
      targetMode: () => targets,
      minTargets: 1,
      maxTargets: Math.min(ai.LostHp, targets.length),
      minCardCount: ai.LostHp,
      maxCards: ai.LostHp,
      cardSort: (a, b) => {
        const aRed = isCardRed(a) ? 0 : 1;
        const bRed = isCardRed(b) ? 0 : 1;
        return aRed !== bRed ? aRed - bRed : cardValue(a) - cardValue(b);
      },
    });
  }
}
