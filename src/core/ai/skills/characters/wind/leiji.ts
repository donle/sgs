import {
  CharacterTriggerSkillTrigger,
  handCount,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class LeiJiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const ai = room.getPlayerById(content.toId);
    const enemies = content.players
      .map(id => room.getPlayerById(id))
      .filter(player => !isFriendly(room, ai, player))
      .sort((a, b) => a.Hp - b.Hp || handCount(a) - handCount(b));
    return {
      fromId: content.toId,
      selectedPlayers: enemies.length > 0 ? [enemies[0].Id] : [],
    } as ClientEventFinder<T>;
  }
}
