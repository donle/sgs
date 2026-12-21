import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  getFriends,
  handCount,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class YingHunSkillTrigger extends CharacterTriggerSkillTrigger {
  private readonly pendingOptionByRoom = new WeakMap<Room, string>();

  protected decide(room: Room, ai: Player, skill: TriggerSkill) {
    const lostHp = ai.LostHp;
    if (lostHp <= 1) {
      return undefined;
    }
    let target: Player | undefined;
    let option = 'option-one';
    const enemies = getEnemies(room, ai)
      .filter(enemy => handCount(enemy) >= lostHp)
      .sort((a, b) => handCount(b) - handCount(a));
    if (enemies.length > 0) {
      target = enemies[0];
    } else {
      const friends = getFriends(room, ai).sort((a, b) => handCount(a) - handCount(b));
      if (friends.length > 0) {
        target = friends[0];
        option = 'option-two';
      }
    }
    if (!target) {
      return undefined;
    }
    const response = triggerSkillUse(room, ai, skill, {
      targetMode: () => [target!],
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
    if (response?.toIds?.[0]) {
      this.pendingOptionByRoom.set(room, option);
    }
    return response;
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const option = this.pendingOptionByRoom.get(room);
    if (!option) {
      return undefined;
    }
    const options = content.options || [];
    const selectedOption = options.find(item => String(item).includes(option));
    if (!selectedOption) {
      return undefined;
    }
    return { fromId: content.toId, selectedOption } as ClientEventFinder<T>;
  }
}
