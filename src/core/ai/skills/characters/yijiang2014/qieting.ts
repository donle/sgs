import {
  CharacterTriggerSkillTrigger,
  sortCardsAsc,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import { PlayerCardsArea } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class QieTingSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(_room: Room, ai: Player, skill: TriggerSkill) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingCardFromPlayerEvent<T extends GameEventIdentifiers.AskForChoosingCardFromPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const handOptions = content.options?.[PlayerCardsArea.HandArea];
    if (!(handOptions instanceof Array) || handOptions.length === 0) {
      return undefined;
    }
    const sorted = sortCardsAsc(room, handOptions);
    return {
      fromId: content.fromId,
      toId: content.toId,
      selectedCard: sorted[sorted.length - 1],
      fromArea: PlayerCardsArea.HandArea,
    } as ClientEventFinder<T>;
  }
}
