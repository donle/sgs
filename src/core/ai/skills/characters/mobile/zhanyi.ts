import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  getCardName,
  getDropableCards,
  getHandCards,
  sortCardsAsc,
} from 'core/ai/skills/characters/common/character_helpers';
import { CardType } from 'core/cards/card';
import type { CardId } from 'core/cards/libs/card_props';
import { Sanguosha } from 'core/game/engine';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class ZhanYiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (ai.Hp <= 1) {
      return undefined;
    }
    const dropable = getDropableCards(room, ai, getHandCards(ai));
    if (dropable.length === 0) {
      return undefined;
    }
    const tricks: CardId[] = [];
    const basics: CardId[] = [];
    const others: CardId[] = [];
    for (const cardId of dropable) {
      try {
        const card = Sanguosha.getCardById(cardId);
        if (card.is(CardType.Trick)) {
          tricks.push(cardId);
        } else if (card.is(CardType.Basic)) {
          basics.push(cardId);
        } else {
          others.push(cardId);
        }
      } catch {
        // ignore invalid card
      }
    }
    const ordered = [
      ...sortCardsAsc(room, tricks),
      ...sortCardsAsc(
        room,
        basics.filter(cardId => !['peach', 'jink'].includes(getCardName(cardId))),
      ),
      ...sortCardsAsc(room, others),
      ...sortCardsAsc(room, basics),
    ];
    for (const cardId of ordered) {
      try {
        if (skill.isAvailableCard(ai.Id, room, cardId, [], []) && skill.cardFilter(room, ai, [cardId], [])) {
          return activeSkillUseFromParams(ai, skill, { cardIds: [cardId], toIds: [] });
        }
      } catch {
        // try next card
      }
    }
    return undefined;
  }
}
