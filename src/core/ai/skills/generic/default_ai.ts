import type { ActiveSkillTrigger } from 'core/ai/ai_skill_trigger';
import { ActiveSkillTriggerClass } from 'core/ai/skills/base/active_skill_trigger';
import { BaseSkillTrigger } from 'core/ai/skills/base/base_trigger';
import { TriggerSkillTriggerClass } from 'core/ai/skills/base/trigger_skill_trigger';
import type { CardId } from 'core/cards/libs/card_props';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import { Sanguosha } from 'core/game/engine';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import { ActiveSkill } from 'core/skills/skill';
import type { TriggerSkill } from 'core/skills/skill';
import { buildGenericActiveSkillUse } from './active_skill_strategies';
import { findCardSkillTargets } from './ai_helpers';
import {
  handleAskForCardDisplayEvent,
  handleAskForCardEvent,
  handleAskForCardResponseEvent,
  handleAskForCardUseEvent,
  handleAskForChoosingCardAvailableTargetEvent,
  handleAskForChoosingCardEvent,
  handleAskForChoosingCardFromPlayerEvent,
  handleAskForChoosingCardWithConditionsEvent,
  handleAskForChoosingOptionsEvent,
  handleAskForChoosingPlayerEvent,
  handleAskForContinuouslyChoosingCardEvent,
  handleAskForPinDianCardEvent,
  handleAskForPlaceCardsInDileEvent,
} from './choice_handlers';
import { buildGenericTriggerSkillResponse } from './trigger_skill_strategies';

const cardSkillTargetModes: Record<string, any> = {
  lightning: 'self',
  muniuliuma: 'self',
};

function safeCanUse(room: Room, ai: Player, skill: ActiveSkill, cardId?: CardId): boolean {
  try {
    return skill.canUse(room, ai, cardId);
  } catch {
    return false;
  }
}

const HIGH_PRIORITY_CARDS = ['wuzhongshengyou', 'shunshouqianyang', 'guohechaiqiao', 'lebusishu', 'bingliangcunduan'];

const SKILLS_AFTER_HIGH_PRIORITY_CARDS = new Set([
  'mou_zhiheng',
  'rende',
  'fanjian',
  'shoufu',
  'guose',
  'liushi',
  'liuli',
]);

const SKILLS_AFTER_ALL_CARDS = new Set(['yanyu', 'huairou']);

export class GenericActiveSkillTrigger extends ActiveSkillTriggerClass<ActiveSkill> {
  public dynamicallyAdjustSkillUsePriority(
    room: Room,
    ai: Player,
    skill: ActiveSkill,
    sortedActions: (ActiveSkill | CardId)[],
  ) {
    const index = sortedActions.indexOf(skill);
    if (index < 0) {
      return sortedActions;
    }

    if (SKILLS_AFTER_ALL_CARDS.has(skill.Name)) {
      let lastCardIndex = -1;
      for (let i = 0; i < sortedActions.length; i++) {
        if (!(sortedActions[i] instanceof ActiveSkill)) {
          lastCardIndex = i;
        }
      }
      if (lastCardIndex > index) {
        const moved = sortedActions[lastCardIndex];
        sortedActions[lastCardIndex] = skill;
        sortedActions[index] = moved;
      }
      return sortedActions;
    }

    if (!SKILLS_AFTER_HIGH_PRIORITY_CARDS.has(skill.Name)) {
      return sortedActions;
    }

    let lastHighPriorityCardIndex = -1;
    for (let i = 0; i < sortedActions.length; i++) {
      const item = sortedActions[i];
      if (item instanceof ActiveSkill) {
        continue;
      }
      try {
        if (HIGH_PRIORITY_CARDS.includes(Sanguosha.getCardById(item).Name)) {
          lastHighPriorityCardIndex = i;
        }
      } catch {
        // ignore unresolved virtual cards
      }
    }

    if (lastHighPriorityCardIndex > index) {
      const moved = sortedActions[lastHighPriorityCardIndex];
      sortedActions[lastHighPriorityCardIndex] = skill;
      sortedActions[index] = moved;
    }

    return sortedActions;
  }

  public readonly skillTrigger = ((room: Room, ai: Player, skill: ActiveSkill, skillInCard?: CardId) => {
    if (skillInCard !== undefined) {
      if (!safeCanUse(room, ai, skill, skillInCard)) {
        return undefined;
      }
      const targetMode = cardSkillTargetModes[skill.Name] || 'enemy';
      const toIds = findCardSkillTargets(room, ai, skill, skillInCard, {
        targetMode,
        ignoreTargets: targetMode === 'self' && skill.Name === 'lightning',
      });
      if (toIds === undefined) {
        return undefined;
      }
      return {
        fromId: ai.Id,
        cardId: skillInCard,
        toIds: toIds.length > 0 ? toIds : undefined,
      } as ClientEventFinder<GameEventIdentifiers.CardUseEvent>;
    }

    const usage = buildGenericActiveSkillUse(room, ai, skill);
    if (!usage) {
      return undefined;
    }
    return {
      fromId: ai.Id,
      skillName: skill.Name,
      cardIds: usage.cardIds,
      toIds: usage.toIds,
    } as ClientEventFinder<GameEventIdentifiers.SkillUseEvent>;
  }) as ActiveSkillTrigger<ActiveSkill>;

  onAskForCardResponseEvent<T extends GameEventIdentifiers.AskForCardResponseEvent>(
    content: ServerEventFinder<T>,
    room: Room,
    availableCards: CardId[],
  ): ClientEventFinder<T> | undefined {
    return handleAskForCardResponseEvent(content as any, room, availableCards) as any;
  }

  onAskForCardUseEvent<T extends GameEventIdentifiers.AskForCardUseEvent>(
    content: ServerEventFinder<T>,
    room: Room,
    availableCards: CardId[],
  ): ClientEventFinder<T> | undefined {
    return handleAskForCardUseEvent(content as any, room, availableCards) as any;
  }

  onAskForCardDisplayEvent<T extends GameEventIdentifiers.AskForCardDisplayEvent>(
    content: ServerEventFinder<T>,
    room: Room,
    _availableCards?: CardId[],
  ): ClientEventFinder<T> | undefined {
    return handleAskForCardDisplayEvent(content as any, room) as any;
  }

  onAskForCardEvent<T extends GameEventIdentifiers.AskForCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForCardEvent(content as any, room) as any;
  }

  onAskForPinDianCardEvent<T extends GameEventIdentifiers.AskForPinDianCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForPinDianCardEvent(content as any, room) as any;
  }

  onAskForChoosingCardEvent<T extends GameEventIdentifiers.AskForChoosingCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingCardEvent(content as any, room) as any;
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingPlayerEvent(content as any, room) as any;
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingOptionsEvent(content as any, room) as any;
  }

  onAskForChoosingCardFromPlayerEvent<T extends GameEventIdentifiers.AskForChoosingCardFromPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingCardFromPlayerEvent(content as any, room) as any;
  }

  onAskForChoosingCardAvailableTargetEvent<T extends GameEventIdentifiers.AskForChoosingCardAvailableTargetEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingCardAvailableTargetEvent(content as any, room) as any;
  }

  onAskForPlaceCardsInDileEvent<T extends GameEventIdentifiers.AskForPlaceCardsInDileEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForPlaceCardsInDileEvent(content as any, room) as any;
  }

  onAskForChoosingCardWithConditionsEvent<T extends GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingCardWithConditionsEvent(content as any, room) as any;
  }

  onAskForContinuouslyChoosingCardEvent<T extends GameEventIdentifiers.AskForContinuouslyChoosingCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForContinuouslyChoosingCardEvent(content as any, room) as any;
  }
}

export class GenericTriggerSkillTrigger extends TriggerSkillTriggerClass<TriggerSkill> {
  public readonly skillTrigger = (
    room: Room,
    ai: Player,
    skill: TriggerSkill,
    onEvent?: ServerEventFinder<GameEventIdentifiers>,
  ): ClientEventFinder<GameEventIdentifiers.AskForSkillUseEvent> | undefined => {
    const response = buildGenericTriggerSkillResponse(room, ai, skill, onEvent);
    if (!response) {
      return undefined;
    }
    return response as any;
  };

  onAskForCardResponseEvent<T extends GameEventIdentifiers.AskForCardResponseEvent>(
    content: ServerEventFinder<T>,
    room: Room,
    availableCards: CardId[],
  ): ClientEventFinder<T> | undefined {
    return handleAskForCardResponseEvent(content as any, room, availableCards) as any;
  }

  onAskForCardUseEvent<T extends GameEventIdentifiers.AskForCardUseEvent>(
    content: ServerEventFinder<T>,
    room: Room,
    availableCards: CardId[],
  ): ClientEventFinder<T> | undefined {
    return handleAskForCardUseEvent(content as any, room, availableCards) as any;
  }

  onAskForCardDisplayEvent<T extends GameEventIdentifiers.AskForCardDisplayEvent>(
    content: ServerEventFinder<T>,
    room: Room,
    _availableCards?: CardId[],
  ): ClientEventFinder<T> | undefined {
    return handleAskForCardDisplayEvent(content as any, room) as any;
  }

  onAskForCardEvent<T extends GameEventIdentifiers.AskForCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForCardEvent(content as any, room) as any;
  }

  onAskForPinDianCardEvent<T extends GameEventIdentifiers.AskForPinDianCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForPinDianCardEvent(content as any, room) as any;
  }

  onAskForChoosingCardEvent<T extends GameEventIdentifiers.AskForChoosingCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingCardEvent(content as any, room) as any;
  }

  onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingPlayerEvent(content as any, room) as any;
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingOptionsEvent(content as any, room) as any;
  }

  onAskForChoosingCardFromPlayerEvent<T extends GameEventIdentifiers.AskForChoosingCardFromPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingCardFromPlayerEvent(content as any, room) as any;
  }

  onAskForChoosingCardAvailableTargetEvent<T extends GameEventIdentifiers.AskForChoosingCardAvailableTargetEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingCardAvailableTargetEvent(content as any, room) as any;
  }

  onAskForPlaceCardsInDileEvent<T extends GameEventIdentifiers.AskForPlaceCardsInDileEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForPlaceCardsInDileEvent(content as any, room) as any;
  }

  onAskForChoosingCardWithConditionsEvent<T extends GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForChoosingCardWithConditionsEvent(content as any, room) as any;
  }

  onAskForContinuouslyChoosingCardEvent<T extends GameEventIdentifiers.AskForContinuouslyChoosingCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    return handleAskForContinuouslyChoosingCardEvent(content as any, room) as any;
  }
}

const genericActiveSkillTrigger = new GenericActiveSkillTrigger();
const genericTriggerSkillTrigger = new GenericTriggerSkillTrigger();

export function isDefaultGenericAiTrigger(trigger: BaseSkillTrigger | undefined): boolean {
  return trigger === genericActiveSkillTrigger || trigger === genericTriggerSkillTrigger;
}

/**
 * Factory used by the skill constructor wrapper to give every active/trigger
 * skill a default AI strategy if the skill did not declare an explicit @AI.
 */
export function createDefaultAiTrigger(skill: any): BaseSkillTrigger | undefined {
  if (!skill) {
    return undefined;
  }
  if (skill.isSideEffectSkill && skill.isSideEffectSkill()) {
    return undefined;
  }
  if (skill.Name === 'cheat') {
    return undefined;
  }
  if (typeof skill.canViewAs === 'function') {
    // ViewAsSkill is handled generically by AiLibrary/ViewAsSkillTriggerClass.
    return undefined;
  }
  if (typeof skill.isTriggerable === 'function') {
    return genericTriggerSkillTrigger;
  }
  if (typeof skill.numberOfTargets === 'function' && typeof skill.isAvailableTarget === 'function') {
    return genericActiveSkillTrigger;
  }
  return undefined;
}
