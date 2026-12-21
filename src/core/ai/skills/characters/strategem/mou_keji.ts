import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  cardValue,
  getDropableCards,
  getMaxCardHoldSafe,
  getHandCards,
  safeCanUseActive,
} from 'core/ai/skills/characters/common/character_helpers';
import type { CardId } from 'core/cards/libs/card_props';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

const enum MouKeJiOption {
  Discard = 0,
  LoseHp = 1,
}

export class MouKeJiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (!safeCanUseActive(room, ai, skill)) {
      return undefined;
    }
    const used = room.getFlag<number[]>(ai.Id, skill.Name) || [];
    const usedDiscard = used.includes(MouKeJiOption.Discard);
    const usedLoseHp = used.includes(MouKeJiOption.LoseHp);
    const dropableCards: CardId[] = getDropableCards(room, ai, getHandCards(ai)).filter(cardId => {
      try {
        return skill.isAvailableCard(ai.Id, room, cardId, [], []);
      } catch {
        return false;
      }
    });
    const getCheapest = (cards: CardId[]) => [...cards].sort((a, b) => cardValue(a) - cardValue(b))[0];
    const canDiscard = !usedDiscard && dropableCards.length > 0;
    const canLoseHp = !usedLoseHp && ai.Hp > 2;
    if (canDiscard) {
      const cheapest = getCheapest(dropableCards);
      if (cheapest !== undefined) {
        const hasExcessCards = ai.getPlayerCards().length > getMaxCardHoldSafe(room, ai);
        const cheapEnough = cardValue(cheapest) <= 55 || hasExcessCards;
        const discardWorthwhile = used.length === 0 ? cheapEnough : ai.Armor < 3 && cheapEnough;
        if (discardWorthwhile) {
          return activeSkillUseFromParams(ai, skill, { cardIds: [cheapest], toIds: [] });
        }
      }
    }
    if (canLoseHp) {
      return activeSkillUseFromParams(ai, skill, { cardIds: [], toIds: [] });
    }
    if (used.length === 0 && canDiscard) {
      const cheapest = getCheapest(dropableCards);
      return cheapest !== undefined
        ? activeSkillUseFromParams(ai, skill, { cardIds: [cheapest], toIds: [] })
        : undefined;
    }
    return undefined;
  }
}
