import {
  CharacterTriggerSkillTrigger,
  getFriends,
  getLowestValueCards,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class ZongXuanSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const allowed = new Set(content.players);
    const friend = getFriends(room, chooser).find(player => allowed.has(player.Id));
    const target = friend ? friend.Id : content.players.length > 0 ? content.players[0] : undefined;
    return { fromId: content.toId, selectedPlayers: target ? [target] : [] } as ClientEventFinder<T>;
  }

  onAskForPlaceCardsInDileEvent<T extends GameEventIdentifiers.AskForPlaceCardsInDileEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const cards = content.cardIds || [];
    if (cards.length === 0) {
      return undefined;
    }
    const bottom = getLowestValueCards(room, cards, 1);
    const top = cards.filter(cardId => !bottom.includes(cardId));
    return { fromId: content.toId, top, bottom } as ClientEventFinder<T>;
  }
}
