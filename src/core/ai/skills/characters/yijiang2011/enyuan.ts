import {
  CharacterTriggerSkillTrigger,
  getLowestValueCards,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import { PlayerCardsArea } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class EnYuanSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForCardEvent<T extends GameEventIdentifiers.AskForCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const amount = content.cardAmount || 1;
    const handCards = getLowestValueCards(room, chooser.getCardIds(PlayerCardsArea.HandArea), amount);
    return { fromId: content.toId, selectedCards: handCards } as ClientEventFinder<T>;
  }
}
