import {
  CharacterTriggerSkillTrigger,
  getFriends,
  getHandCards,
  getLowestValueCards,
  handCount,
  isFriendly,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class BingZhengSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill) {
    const enemiesWithExcess = room
      .getOtherPlayers(ai.Id)
      .filter(player => !isFriendly(room, ai, player) && handCount(player) > player.Hp)
      .sort((a, b) => {
        const aExcess = handCount(a) - a.Hp;
        const bExcess = handCount(b) - b.Hp;
        if (aExcess === bExcess) {
          return handCount(b) - handCount(a);
        }
        return aExcess === 1 ? -1 : bExcess === 1 ? 1 : bExcess - aExcess;
      });
    const friendCandidates = [ai, ...getFriends(room, ai)]
      .filter((player, index, array) => array.findIndex(p => p.Id === player.Id) === index)
      .filter(player => handCount(player) < player.Hp)
      .sort((a, b) => {
        const aGap = Math.abs(a.Hp - (handCount(a) + 1));
        const bGap = Math.abs(b.Hp - (handCount(b) + 1));
        return aGap - bGap || handCount(a) - handCount(b);
      });
    const candidates = [...enemiesWithExcess, ...friendCandidates];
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
    if (!isFriendly(room, ai, target)) {
      const dropOption =
        handCount(target) > target.Hp ? options.find(option => String(option) === 'bingzheng:drop') : undefined;
      if (dropOption) {
        return { fromId: content.toId, selectedOption: dropOption } as ClientEventFinder<T>;
      }
    }
    const drawOption = options.find(option => String(option) === 'bingzheng:draw');
    return drawOption ? ({ fromId: content.toId, selectedOption: drawOption } as ClientEventFinder<T>) : undefined;
  }

  onAskForCardEvent<T extends GameEventIdentifiers.AskForCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const targetId = this.pendingTargetByRoom.get(room);
    if (!targetId) {
      return undefined;
    }
    const ai = room.getPlayerById(content.toId);
    if (!isFriendly(room, ai, targetId)) {
      return { fromId: content.toId, selectedCards: [] } as ClientEventFinder<T>;
    }
    const cards = getLowestValueCards(room, getHandCards(ai), content.cardAmount || 1);
    return { fromId: content.toId, selectedCards: cards } as ClientEventFinder<T>;
  }
}
