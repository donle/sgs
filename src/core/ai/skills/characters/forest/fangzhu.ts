import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class FangZhuSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => getEnemies(room, ai),
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    const flipOption = options.find(option => String(option).includes('option-one'));
    const discardOption = options.find(option => String(option).includes('option-two'));
    if (!flipOption && !discardOption) {
      return undefined;
    }
    if (!flipOption) {
      return { fromId: content.toId, selectedOption: discardOption } as ClientEventFinder<T>;
    }
    if (!discardOption) {
      return { fromId: content.toId, selectedOption: flipOption } as ClientEventFinder<T>;
    }
    const ai = room.getPlayerById(content.toId);
    let lostHp = 1;
    try {
      if (content.askedBy) {
        lostHp = Math.max(room.getPlayerById(content.askedBy).LostHp, 1);
      }
    } catch {
      lostHp = 1;
    }
    if (!ai.isFaceUp() || ai.Hp <= 2 || lostHp > 2) {
      return { fromId: content.toId, selectedOption: flipOption } as ClientEventFinder<T>;
    }
    return { fromId: content.toId, selectedOption: discardOption } as ClientEventFinder<T>;
  }
}
