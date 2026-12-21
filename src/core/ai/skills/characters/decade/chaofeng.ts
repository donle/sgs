import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getCardName,
  getHandCards,
  pickLowValueDropCards,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class ChaoFengSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const cards = pickLowValueDropCards(room, ai, 1).filter(cardId => getHandCards(ai).includes(cardId));
    if (cards.length === 0) {
      return undefined;
    }
    if (getCardName(cards[0]) === 'peach' && ai.isInjured()) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, {
      ignoreTargets: true,
      minCardCount: 1,
      maxCards: 1,
      cardFilter: cardId => cardId === cards[0],
    });
  }
}
