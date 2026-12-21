import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  getFriends,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class YaJiaoSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const chooser = room.getPlayerById(content.toId);
    const allowed = new Set(content.players);
    const text = JSON.stringify(content.conversation || '').toLowerCase();
    if (text.includes('obtain') || text.includes('获得')) {
      const candidate = [chooser, ...getFriends(room, chooser)].find(
        (player, index, array) => array.findIndex(p => p.Id === player.Id) === index && allowed.has(player.Id),
      );
      return { fromId: content.toId, selectedPlayers: candidate ? [candidate.Id] : [] } as ClientEventFinder<T>;
    }
    const enemy = getEnemies(room, chooser)
      .filter(player => allowed.has(player.Id))
      .sort((a, b) => b.getPlayerCards().length - a.getPlayerCards().length)[0];
    return { fromId: content.toId, selectedPlayers: enemy ? [enemy.Id] : [] } as ClientEventFinder<T>;
  }
}
