import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  cardValue,
  getDropableCards,
  getEnemies,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import { CardType } from 'core/cards/card';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import { Sanguosha } from 'core/game/engine';
import type { Player } from 'core/player/player';
import { PlayerCardsArea } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class MieJiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const enemies = getEnemies(room, ai)
      .filter(player => player.getPlayerCards().length > 0)
      .sort((a, b) => handCount(b) - handCount(a));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
    });
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    const trickOption = options.find(option => String(option) === 'mieji:trick');
    const dropOption = options.find(option => String(option) === 'mieji:drop');
    if (!trickOption) {
      return dropOption ? ({ fromId: content.toId, selectedOption: dropOption } as ClientEventFinder<T>) : undefined;
    }
    if (!dropOption) {
      return { fromId: content.toId, selectedOption: trickOption } as ClientEventFinder<T>;
    }
    const chooser = room.getPlayerById(content.toId);
    const trickCards = chooser.getCardIds(PlayerCardsArea.HandArea).filter(cardId => {
      try {
        return Sanguosha.getCardById(cardId).is(CardType.Trick);
      } catch {
        return false;
      }
    });
    const trickCost =
      trickCards.length > 0 ? Math.min(...trickCards.map(cardId => cardValue(cardId))) : Number.MAX_SAFE_INTEGER;
    const nonTrickCards = getDropableCards(room, chooser).filter(cardId => {
      try {
        return !Sanguosha.getCardById(cardId).is(CardType.Trick);
      } catch {
        return false;
      }
    });
    const dropCost = nonTrickCards
      .map(cardId => cardValue(cardId))
      .sort((a, b) => a - b)
      .slice(0, 2)
      .reduce((sum, value) => sum + value, 0);
    const selectedOption = dropCost < trickCost ? dropOption : trickOption;
    return { fromId: content.toId, selectedOption } as ClientEventFinder<T>;
  }
}
