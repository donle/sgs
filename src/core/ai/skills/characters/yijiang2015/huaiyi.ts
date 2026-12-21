import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getHandCards,
  isCardRed,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class HuaiYiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const handCards = getHandCards(ai);
    if (handCards.length === 0) {
      return undefined;
    }
    const firstRed = isCardRed(handCards[0]);
    const sameColor = handCards.every(cardId => isCardRed(cardId) === firstRed);
    if (!sameColor && ai.Hp <= 1) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, { ignoreCards: true, ignoreTargets: true });
  }
}
