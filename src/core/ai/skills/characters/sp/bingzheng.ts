import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  getFriends,
  handCount,
  isFriendly,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class BingZhengSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const enemies = getEnemies(room, ai)
      .filter(player => handCount(player) > player.Hp)
      .sort((a, b) => handCount(b) - b.Hp - (handCount(a) - a.Hp));
    const friends = getFriends(room, ai)
      .filter(player => handCount(player) < player.Hp)
      .sort((a, b) => handCount(a) - handCount(b));
    const candidates = [...enemies, ...friends];
    if (candidates.length === 0) {
      return undefined;
    }
    const response = triggerSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
    if (response && response.toIds && response.toIds[0]) {
      this.pendingTargetByRoom.set(room, response.toIds[0]);
    }
    return response;
  }

  private readonly pendingTargetByRoom = new WeakMap<Room, string>();

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    const targetId = this.pendingTargetByRoom.get(room);
    if (!targetId) {
      return undefined;
    }
    const ai = room.getPlayerById(content.toId);
    const target = room.getPlayerById(targetId);
    if (!isFriendly(room, ai, target) && handCount(target) > target.Hp) {
      const dropOption = options.find(option => String(option) === 'bingzheng:drop');
      if (dropOption) {
        return { fromId: content.toId, selectedOption: dropOption } as ClientEventFinder<T>;
      }
    }
    return undefined;
  }
}
