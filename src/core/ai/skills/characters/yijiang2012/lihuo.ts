import {
  CharacterTriggerSkillTrigger,
  isEnemy,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class LiHuoSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const target = content.players
      .map(playerId => room.getPlayerById(playerId))
      .filter(player => isEnemy(room, chooser, player))
      .sort((a, b) => a.Hp - b.Hp)[0];
    return {
      fromId: content.toId,
      selectedPlayers: target ? [target.Id] : content.players.length > 0 ? [content.players[0]] : [],
    } as ClientEventFinder<T>;
  }
}
