import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  cardValue,
  getCardName,
  getCardSuit,
  getHandCards,
  sortCardsAsc,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class GongQiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const suitScore: Record<number, number> = {};
    for (const cardId of getHandCards(ai)) {
      if (getCardName(cardId) === 'slash') {
        const suit = getCardSuit(cardId);
        suitScore[suit] = (suitScore[suit] || 0) + 1;
      }
    }
    const candidates = sortCardsAsc(
      room,
      ai.getPlayerCards().filter(cardId => {
        try {
          return room.canDropCard(ai.Id, cardId) && skill.isAvailableCard(ai.Id, room, cardId, [], []);
        } catch {
          return false;
        }
      }),
    );
    if (candidates.length === 0) {
      return undefined;
    }
    candidates.sort(
      (a, b) => (suitScore[getCardSuit(b)] || 0) - (suitScore[getCardSuit(a)] || 0) || cardValue(a) - cardValue(b),
    );
    const chosen = candidates[0];
    return activeSkillUse(room, ai, skill, {
      ignoreTargets: true,
      minCardCount: 1,
      maxCards: 1,
      cardFilter: cardId => cardId === chosen,
    });
  }
}
