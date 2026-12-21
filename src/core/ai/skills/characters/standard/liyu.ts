import {
  CharacterTriggerSkillTrigger,
  isEnemy,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class LiYuSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const enemyTarget = content.players
      .map(playerId => room.getPlayerById(playerId))
      .find(player => isEnemy(room, chooser, player));
    const target = enemyTarget ? enemyTarget.Id : content.players[0];
    return { fromId: content.toId, selectedPlayers: target ? [target] : [] } as ClientEventFinder<T>;
  }
}
