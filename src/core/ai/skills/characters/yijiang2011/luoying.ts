import { CharacterTriggerSkillTrigger, triggerInvoke } from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class LuoYingSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(_room: Room, ai: Player, skill: TriggerSkill) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingCardWithConditionsEvent<T extends GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>(
    content: ServerEventFinder<T>,
    _room: Room,
  ): ClientEventFinder<T> | undefined {
    const cardIds = (content as any).cardIds;
    if (cardIds instanceof Array) {
      return {
        fromId: content.toId,
        selectedCards: [...cardIds],
      } as ClientEventFinder<T>;
    }
    return undefined;
  }
}
