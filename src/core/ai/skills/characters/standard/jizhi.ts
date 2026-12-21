import {
  CharacterTriggerSkillTrigger,
  getMaxCardHoldSafe,
  handCount,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class JiZhiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(_room: Room, ai: Player, skill: TriggerSkill) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    const ai = room.getPlayerById(content.toId);
    const discardOption = options.find(option => String(option).includes('discard'));
    const keepOption = options.find(option => String(option).includes('keep'));
    if (discardOption && handCount(ai) > getMaxCardHoldSafe(room, ai)) {
      return { fromId: content.toId, selectedOption: discardOption } as ClientEventFinder<T>;
    }
    return {
      fromId: content.toId,
      selectedOption: keepOption || options[options.length - 1] || options[0],
    } as ClientEventFinder<T>;
  }
}
