import {
  CharacterTriggerSkillTrigger,
  cardValue,
  getLowestValueCards,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { CardId } from 'core/cards/libs/card_props';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import { PlayerCardsArea } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class PoJunSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const event = onEvent as { toId?: string } | undefined;
    if (event?.toId && !isFriendly(room, ai, event.toId)) {
      return triggerInvoke(ai, skill);
    }
    return undefined;
  }

  onAskForChoosingCardWithConditionsEvent<T extends GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const fields = (content.customCardFields || {}) as Record<string, CardId[] | number>;
    const handField = fields[PlayerCardsArea.HandArea];
    const equipField = fields[PlayerCardsArea.EquipArea];
    const handAmount = typeof handField === 'number' ? handField : Array.isArray(handField) ? handField.length : 0;
    const equipCards = Array.isArray(equipField) ? equipField : [];
    if (handAmount === 0 && equipCards.length === 0) {
      return undefined;
    }
    const cheapestEquip = equipCards.length > 0 ? getLowestValueCards(room, equipCards, 1)[0] : undefined;
    if (handAmount > 0 && cheapestEquip !== undefined && cardValue(cheapestEquip) <= 45) {
      return {
        fromId: content.toId,
        selectedCards: [cheapestEquip],
      } as ClientEventFinder<T>;
    }
    if (handAmount > 0) {
      return {
        fromId: content.toId,
        selectedCardsIndex: [0],
      } as ClientEventFinder<T>;
    }
    if (cheapestEquip !== undefined) {
      return {
        fromId: content.toId,
        selectedCards: [cheapestEquip],
      } as ClientEventFinder<T>;
    }
    return undefined;
  }
}
