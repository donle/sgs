import { CardType } from 'core/cards/card';
import { EquipCard } from 'core/cards/equip_card';
import { CardMatcher } from 'core/cards/libs/card_matcher';
import type { CardId } from 'core/cards/libs/card_props';
import { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import { EventPacker } from 'core/event/event_packer';
import { Sanguosha } from 'core/game/engine';
import { PlayerCardsArea } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import { System } from 'core/shares/libs/system';
import { ActiveSkill, FilterSkill, TriggerSkill, ViewAsSkill } from 'core/skills/skill';
import { PlayerAI } from './ai';
import { AiLibrary } from './ai_lib';
import { ActiveSkillTriggerClass } from './skills/base/active_skill_trigger';
import { TriggerSkillTriggerClass } from './skills/base/trigger_skill_trigger';
import { ViewAsSkillTriggerClass } from './skills/base/view_as_skill_trigger';
import {
  handleAskForChoosingCardAvailableTargetEvent,
  handleAskForChoosingCardFallback,
  handleAskForChoosingOptionsFallback,
  handleAskForChoosingPlayerEvent,
} from './skills/generic/choice_handlers';

export class SmartAI extends PlayerAI {
  public static get Instance() {
    if (!this.instance) {
      this.instance = new SmartAI();
    }

    return this.instance;
  }

  protected onAskForPlayCardsOrSkillsEvent<T extends GameEventIdentifiers.AskForPlayCardsOrSkillsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    const { toId: fromId } = content as ServerEventFinder<GameEventIdentifiers.AskForPlayCardsOrSkillsEvent>;
    const from = room.getPlayerById(fromId);

    const skills = from.getSkills<ActiveSkill>('active');
    const cards = AiLibrary.sortCardsUsePriority(room, from);
    const actionItems = AiLibrary.sortCardAndSkillUsePriority(room, from, skills, cards);

    for (const item of actionItems) {
      if (item instanceof ActiveSkill) {
        const useSkill = item
          .tryToCallAiTrigger<ActiveSkillTriggerClass>()
          ?.skillTrigger(room, from, item, undefined as any) as
          | ClientEventFinder<GameEventIdentifiers.SkillUseEvent>
          | undefined;

        if (useSkill) {
          const useSkillEvent: ClientEventFinder<GameEventIdentifiers.AskForPlayCardsOrSkillsEvent> = {
            fromId,
            end: false,
            eventName: GameEventIdentifiers.SkillUseEvent,
            event: useSkill,
          };

          return useSkillEvent;
        }
      } else {
        const card = Sanguosha.getCardById(item);
        const cardSkill = card.Skill;
        const aiSkill = cardSkill.tryToCallAiTrigger<ActiveSkillTriggerClass>();

        if (cardSkill instanceof ActiveSkill && aiSkill?.reforgeTrigger(room, from, cardSkill, item)) {
          const reforgeEvent: ClientEventFinder<GameEventIdentifiers.AskForPlayCardsOrSkillsEvent> = {
            fromId,
            end: false,
            eventName: GameEventIdentifiers.ReforgeEvent,
            event: {
              cardId: item,
              fromId,
            },
          };

          return reforgeEvent;
        }

        if (!from.canUseCard(room, item)) {
          continue;
        }

        if (card.BaseType === CardType.Equip) {
          //@@TODO: equip comparison here
          if (from.getEquipment((card as EquipCard).EquipType) === undefined) {
            const equipCardUseEvent: ClientEventFinder<GameEventIdentifiers.CardUseEvent> = {
              fromId: from.Id,
              cardId: item,
            };

            const equipUse: ClientEventFinder<GameEventIdentifiers.AskForPlayCardsOrSkillsEvent> = {
              fromId: from.Id,
              eventName: GameEventIdentifiers.CardUseEvent,
              end: false,
              event: equipCardUseEvent,
            };
            return equipUse;
          } else {
            continue;
          }
        }

        const useCard =
          cardSkill instanceof ActiveSkill &&
          (aiSkill?.skillTrigger(room, from, cardSkill, item) as
            | ClientEventFinder<GameEventIdentifiers.CardUseEvent>
            | undefined);
        if (useCard) {
          const useCardEvent: ClientEventFinder<GameEventIdentifiers.AskForPlayCardsOrSkillsEvent> = {
            fromId,
            end: false,
            eventName: GameEventIdentifiers.CardUseEvent,
            event: useCard,
          };

          return useCardEvent;
        }
      }
    }

    const endEvent: ClientEventFinder<GameEventIdentifiers.AskForPlayCardsOrSkillsEvent> = {
      fromId,
      end: true,
    };
    return endEvent;
  }

  protected onAskForSkillUseEvent<T extends GameEventIdentifiers.AskForSkillUseEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    const { invokeSkillNames, toId, triggeredOnEvent } =
      content as ServerEventFinder<GameEventIdentifiers.AskForSkillUseEvent>;

    const from = room.getPlayerById(toId);
    for (const skillName of invokeSkillNames) {
      const skill = Sanguosha.getSkillBySkillName<TriggerSkill>(skillName);
      const aiSkill = skill.tryToCallAiTrigger<TriggerSkillTriggerClass>();

      let skillCardId: CardId | undefined;
      if (from.getEquipSkills().includes(skill)) {
        skillCardId = from
          .getCardIds(PlayerCardsArea.EquipArea)
          .find(cardId => Sanguosha.getCardById(cardId).Skill === skill);
      }
      const triggerEvent = aiSkill?.skillTrigger(room, from, skill, triggeredOnEvent, skillCardId);
      if (triggerEvent) {
        return triggerEvent;
      }
    }

    if (EventPacker.isUncancellableEvent(content)) {
      const skillUse: ClientEventFinder<GameEventIdentifiers.AskForSkillUseEvent> = {
        invoke: invokeSkillNames !== undefined && invokeSkillNames[0] !== undefined ? invokeSkillNames[0] : undefined,
        fromId: toId,
      };
      return skillUse;
    }

    const skillUse: ClientEventFinder<GameEventIdentifiers.AskForSkillUseEvent> = {
      fromId: toId,
    };
    return skillUse;
  }

  protected onAskForCardResponseEvent<T extends GameEventIdentifiers.AskForCardResponseEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    const { toId, cardMatcher, byCardId, cardUserId } =
      content as ServerEventFinder<GameEventIdentifiers.AskForCardResponseEvent>;
    const toPlayer = room.getPlayerById(toId);
    const cardMatcherInstance = new CardMatcher(cardMatcher);
    const availableCards = AiLibrary.findAvailableCardsToResponse(room, toPlayer, content, cardMatcherInstance);

    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForCardResponseEvent?.(content, room, availableCards);
      if (response) {
        return response;
      }
    }

    const cardNames = cardMatcherInstance.Matcher.generalName || cardMatcherInstance.Matcher.name || [];
    for (const cardName of cardNames) {
      const skill = Sanguosha.getSkillBySkillName(cardName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForCardResponseEvent?.(content, room, availableCards);
      if (response) {
        return response;
      }
    }

    if (EventPacker.isUncancellableEvent(content)) {
      const cardResponse: ClientEventFinder<GameEventIdentifiers.AskForCardResponseEvent> = {
        fromId: toId,
        cardId: availableCards.length > 0 ? AiLibrary.sortCardbyValue(availableCards)[0] : undefined,
      };

      return cardResponse;
    } else {
      let cardId: CardId | undefined = availableCards[0];
      if (
        CardMatcher.match(cardMatcher, new CardMatcher({ name: ['jink'] })) &&
        !AiLibrary.shouldUseJink(room, toPlayer, availableCards, byCardId, cardUserId)
      ) {
        cardId = undefined;
      }

      const cardResponse: ClientEventFinder<GameEventIdentifiers.AskForCardResponseEvent> = {
        fromId: toId,
        cardId,
      };
      return cardResponse;
    }
  }

  protected onAskForCardUseEvent<T extends GameEventIdentifiers.AskForCardUseEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    const { toId, cardMatcher } = content as ServerEventFinder<GameEventIdentifiers.AskForCardUseEvent>;
    const toPlayer = room.getPlayerById(toId);
    const cardMatcherInstance = new CardMatcher(cardMatcher);
    const availableCards = AiLibrary.findAvailableCardsToUse(room, toPlayer, cardMatcherInstance);

    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForCardUseEvent?.(content, room, availableCards);
      if (response) {
        return response;
      }
    }

    const cardNames = cardMatcherInstance.Matcher.generalName || cardMatcherInstance.Matcher.name || [];
    for (const cardName of cardNames) {
      const skill = Sanguosha.getSkillBySkillName(cardName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForCardUseEvent?.(content, room, availableCards);
      if (response) {
        return response;
      }
    }

    if (EventPacker.isUncancellableEvent(content)) {
      const cardResponse: ClientEventFinder<GameEventIdentifiers.AskForCardUseEvent> = {
        fromId: toId,
        cardId: availableCards.length > 0 ? AiLibrary.sortCardbyValue(availableCards)[0] : undefined,
        toIds: content.scopedTargets,
      };
      return cardResponse;
    } else {
      let cardResponse: ClientEventFinder<GameEventIdentifiers.AskForCardUseEvent> = { fromId: toId };
      const cardIds = AiLibrary.askAiUseCard(
        room,
        toId,
        availableCards,
        cardMatcher,
        content.byCardId,
        content.cardUserId,
      );

      if (cardIds.length > 0) {
        cardResponse = {
          cardId: AiLibrary.sortCardbyValue(cardIds)[0],
          fromId: toId,
          toIds: content.scopedTargets,
        };
      }

      return cardResponse;
    }
  }

  protected onAskForCardDropEvent<T extends GameEventIdentifiers.AskForCardDropEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    const { toId, cardAmount, fromArea, except } =
      content as ServerEventFinder<GameEventIdentifiers.AskForCardDropEvent>;
    const to = room.getPlayerById(toId);
    const availableCards = fromArea.reduce<CardId[]>((savedCards, area) => {
      for (const card of to.getCardIds(area)) {
        if (!to.getSkills<FilterSkill>('filter').find(skill => skill.canDropCard(card, room, toId) === false)) {
          savedCards.push(card);
        }
      }

      return savedCards;
    }, []);

    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForCardDropEvent?.(content, room, availableCards);
      if (response) {
        return response;
      }
    }

    const cardDrop: ClientEventFinder<GameEventIdentifiers.AskForCardDropEvent> = {
      fromId: toId,
      droppedCards: [],
    };

    if (EventPacker.isUncancellableEvent(content) || content.triggeredBySkills !== undefined) {
      let cards = fromArea.reduce<CardId[]>(
        (allCards, area) => [...allCards, ...to.getCardIds(area).filter(cardId => !except?.includes(cardId))],
        [],
      );

      if (cards.length === 0) {
        return cardDrop;
      }

      const holdAmount =
        cards.length -
        (cardAmount instanceof Array ? (content.triggeredBySkills ? cardAmount[0] : cardAmount[1]) : cardAmount);
      cards = AiLibrary.sortCardbyValue(cards);
      cardDrop.droppedCards = cards.slice(holdAmount);
    }
    return cardDrop;
  }

  protected onAskForPeachEvent<T extends GameEventIdentifiers.AskForPeachEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    const { fromId, toId } = content;
    const selfRescue = fromId === toId;
    const from = room.getPlayerById(fromId);
    const to = room.getPlayerById(toId);
    if (!AiLibrary.areTheyFriendly(from, to, room.Info.gameMode)) {
      return {
        fromId: content.fromId,
      };
    }

    const peachMatcher = new CardMatcher({ generalName: selfRescue ? ['alcohol', 'peach'] : ['peach'] });
    const rescueCards = AiLibrary.findCardsByMatcher(room, from, peachMatcher);
    const alcoholCard = rescueCards.find(cardId => Sanguosha.getCardById(cardId).GeneralName === 'alcohol');

    if (rescueCards.length > 0) {
      const usePeach: ClientEventFinder<T> = {
        fromId: content.fromId,
        cardId: alcoholCard || rescueCards[0],
      };
      return usePeach;
    }

    // ViewAsSkill fallback (e.g. JiJiu / LongDan / HuoMo): convert a card into Peach/Alcohol
    for (const viewAsSkill of from.getSkills<ViewAsSkill>('viewAs')) {
      try {
        if (!viewAsSkill.canUse(room, from)) {
          continue;
        }
      } catch {
        continue;
      }

      const availableCards: CardId[] = [];
      for (const area of viewAsSkill.availableCardAreas()) {
        if (area === PlayerCardsArea.OutsideArea) {
          for (const cards of Object.values(from.getOutsideAreaCards())) {
            availableCards.push(...(cards as CardId[]));
          }
        } else {
          availableCards.push(...from.getCardIds(area));
        }
      }

      const possibilities = ViewAsSkillTriggerClass.createViewAsPossibilities(
        room,
        from,
        availableCards,
        viewAsSkill,
        peachMatcher,
        [toId],
      );
      for (const possibility of possibilities) {
        let viewAsNames: string[] = [];
        try {
          viewAsNames = viewAsSkill.canViewAs(room, from, possibility, peachMatcher);
        } catch {
          viewAsNames = [];
        }
        for (const viewAsName of viewAsNames) {
          try {
            const virtualCard = viewAsSkill.viewAs(possibility, from, viewAsName);
            if (peachMatcher.match(Sanguosha.getCardById(virtualCard.Id))) {
              const usePeach: ClientEventFinder<T> = {
                fromId: content.fromId,
                cardId: virtualCard.Id,
              };
              return usePeach;
            }
          } catch {
            // try next conversion
          }
        }
      }
    }

    const usePeach: ClientEventFinder<T> = {
      fromId: content.fromId,
      cardId: undefined,
    };
    return usePeach;
  }

  protected onAskForCardDisplayEvent<T extends GameEventIdentifiers.AskForCardDisplayEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    const { cardAmount, cardMatcher, toId } = content;
    const to = room.getPlayerById(toId);
    const handCards = to.getCardIds(PlayerCardsArea.HandArea);

    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForCardDisplayEvent?.(content, room, handCards);
      if (response) {
        return response;
      }
    }

    const displayedCards =
      cardMatcher === undefined
        ? handCards.slice(0, cardAmount)
        : handCards
            .filter(cardId => CardMatcher.match(cardMatcher, Sanguosha.getCardById(cardId)))
            .slice(0, cardAmount);

    const displayCards: ClientEventFinder<T> = {
      fromId: toId,
      selectedCards: displayedCards,
    };

    return displayCards;
  }
  protected onAskForCardEvent<T extends GameEventIdentifiers.AskForCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForCardEvent?.(content, room);
      if (response) {
        return response;
      }
    }

    const { cardAmount, cardAmountRange, cardMatcher, toId, fromArea } = content;
    const amount = cardAmount || (cardAmountRange && cardAmountRange[0]);
    const to = room.getPlayerById(toId);
    const selectedCards = fromArea
      .reduce<CardId[]>((allCards, area) => {
        if (cardMatcher) {
          allCards.push(
            ...to.getCardIds(area).filter(card => CardMatcher.match(cardMatcher, Sanguosha.getCardById(card))),
          );
        } else {
          allCards.push(...to.getCardIds(area));
        }
        return allCards;
      }, [])
      .slice(0, amount);
    const selectCard: ClientEventFinder<GameEventIdentifiers.AskForCardEvent> = {
      fromId: toId,
      selectedCards,
    };
    return selectCard;
  }

  protected onAskForPinDianCardEvent<T extends GameEventIdentifiers.AskForPinDianCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForPinDianCardEvent?.(content, room);
      if (response) {
        return response;
      }
    }

    const handCards = room.getPlayerById(content.toId).getCardIds(PlayerCardsArea.HandArea);
    const sortedCards = [...handCards].sort(
      (a, b) => Sanguosha.getCardById(b).CardNumber - Sanguosha.getCardById(a).CardNumber,
    );
    const pindianEvent: ClientEventFinder<T> = {
      fromId: content.toId,
      pindianCard: sortedCards[0] || handCards[0],
    };

    return pindianEvent;
  }

  protected onAskForChoosingCardEvent<T extends GameEventIdentifiers.AskForChoosingCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForChoosingCardEvent?.(content, room);
      if (response) {
        return response;
      }
    }

    const { cardIds, cardMatcher, toId, amount, customCardFields } = content;
    const genericFallback = handleAskForChoosingCardFallback(content as any, room);
    if (genericFallback) {
      return genericFallback as any;
    }

    let selectedCardIndex: number[] | undefined;
    let selectedCards: CardId[] | undefined;

    if (cardIds !== undefined) {
      selectedCardIndex = typeof cardIds === 'number' ? new Array(amount).fill(0).map((_, index) => index) : undefined;
      selectedCards =
        cardIds instanceof Array
          ? cardIds
              .filter(cardId => (cardMatcher ? CardMatcher.match(cardMatcher, Sanguosha.getCardById(cardId)) : cardId))
              .slice(0, amount)
          : undefined;
    } else if (customCardFields !== undefined) {
      let avaliableCards: CardId[] | undefined = [];
      for (const cards of Object.values(customCardFields)) {
        if (cards instanceof Array) {
          avaliableCards = avaliableCards.concat([...cards]);
        }
      }

      selectedCards = avaliableCards
        .filter(cardId => (cardMatcher ? CardMatcher.match(cardMatcher, Sanguosha.getCardById(cardId)) : cardId))
        .slice(0, amount);
    }

    const chooseCard: ClientEventFinder<T> = {
      fromId: toId,
      selectedCardIndex,
      selectedCards,
    };

    return chooseCard;
  }

  protected onAskForChoosingPlayerEvent<T extends GameEventIdentifiers.AskForChoosingPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForChoosingPlayerEvent?.(content, room);
      if (response) {
        return response;
      }
    }

    const fallback = handleAskForChoosingPlayerEvent(content as any, room);
    if (fallback) {
      return fallback as any;
    }
    const { requiredAmount, players, toId } = content;
    const amount = requiredAmount instanceof Array ? requiredAmount[0] : requiredAmount;
    const choosePlayer: ClientEventFinder<T> = {
      fromId: toId,
      selectedPlayers: players.slice(0, amount),
    };
    return choosePlayer;
  }
  protected onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForChoosingOptionsEvent?.(content, room);
      if (response) {
        return response;
      }
    }

    const { toId, options } = content;
    const genericResponse = handleAskForChoosingOptionsFallback(content as any, room);
    if (genericResponse) {
      return genericResponse as any;
    }
    const chooseOptions: ClientEventFinder<T> = {
      selectedOption: options[0],
      fromId: toId,
    };

    return chooseOptions;
  }
  protected onAskForChoosingCharacterEvent<T extends GameEventIdentifiers.AskForChoosingCharacterEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForChoosingCharacterEvent?.(content, room);
      if (response) {
        return response;
      }
    }

    const { characterIds, toId } = content;
    const chooseCharacter: ClientEventFinder<T> = {
      chosenCharacterIds: characterIds,
      fromId: toId,
    };

    return chooseCharacter;
  }
  protected onAskForChoosingCardAvailableTargetEvent<
    T extends GameEventIdentifiers.AskForChoosingCardAvailableTargetEvent,
  >(content: ServerEventFinder<T>, room: Room) {
    for (const skillName of (content as any).triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForChoosingCardAvailableTargetEvent?.(content, room);
      if (response) {
        return response;
      }
    }
    const fallback = handleAskForChoosingCardAvailableTargetEvent(content as any, room);
    if (fallback) {
      return fallback as any;
    }
    return {
      fromId: (content as any).user,
    } as ClientEventFinder<T>;
  }

  protected onAskForChoosingCardFromPlayerEvent<T extends GameEventIdentifiers.AskForChoosingCardFromPlayerEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForChoosingCardFromPlayerEvent?.(content, room);
      if (response) {
        return response;
      }
    }

    const { options, fromId, toId } = content;

    const chooseCard = AiLibrary.askAiChooseCardFromPlayer(room, fromId, toId, options);
    return chooseCard;
  }

  protected onAskForPlaceCardsInDileEvent<T extends GameEventIdentifiers.AskForPlaceCardsInDileEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    for (const skillName of content.triggeredBySkills || []) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForPlaceCardsInDileEvent?.(content, room);
      if (response) {
        return response;
      }
    }

    const placeCards: ClientEventFinder<T> = {
      top: content.cardIds.slice(0, content.top),
      bottom: content.cardIds.slice(content.top, content.top + content.bottom),
      fromId: content.toId,
    };

    return placeCards;
  }
  protected onAskForContinuouslyChoosingCardEvent<T extends GameEventIdentifiers.AskForContinuouslyChoosingCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ) {
    const { toId, cardIds, selected, triggeredBySkills } = content;
    for (const skillName of triggeredBySkills!) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForContinuouslyChoosingCardEvent?.(content, room);
      if (response) {
        return response;
      }
    }

    const selectedCard = cardIds.find(cardId => !selected.find(selectCard => selectCard.card === cardId))!;
    const chooseCard: ClientEventFinder<T> = {
      selectedCard,
      fromId: toId,
    };

    return chooseCard;
  }

  protected onAskForChoosingCardWithConditionsEvent<
    T extends GameEventIdentifiers.AskForChoosingCardWithConditionsEvent,
  >(content: ServerEventFinder<T>, room: Room): ClientEventFinder<T> {
    const { amount, customCardFields, cardIds, cardFilter, involvedTargets, triggeredBySkills } = content;

    for (const skillName of triggeredBySkills!) {
      const skill = Sanguosha.getSkillBySkillName(skillName);
      const aiSkill = skill.tryToCallAiTrigger();

      const response = aiSkill?.onAskForChoosingCardWithConditionsEvent?.(content, room);
      if (response) {
        return response;
      }
    }

    const selectedCards: CardId[] = [];
    let selectedCardsIndex: number[] = [];
    const cardAmount = amount instanceof Array ? amount[0] : amount;

    if (cardIds !== undefined) {
      if (cardIds instanceof Array) {
        selectedCards.push(...cardIds.slice(0, cardAmount));
      } else {
        selectedCardsIndex = Array.from(Array(cardAmount).keys());
      }
    } else if (cardFilter !== undefined) {
      const matcher = System.AskForChoosingCardEventFilters[cardFilter];
      const allCards: CardId[] = [];
      for (const cards of Object.values(customCardFields!)) {
        if (cards instanceof Array) {
          allCards.push(...cards);
        }
      }

      for (const cards of Object.values(customCardFields!)) {
        if (cards instanceof Array) {
          for (const card of cards) {
            if (cardAmount && selectedCardsIndex.length + selectedCards.length === cardAmount) {
              break;
            }
            if (
              !matcher(
                allCards,
                selectedCards,
                card,
                involvedTargets?.map(target => room.getPlayerById(target)),
              )
            ) {
              selectedCards.push(card);
            }
          }
        } else {
          selectedCardsIndex.push(...Array.from(Array(cardAmount).keys()).map(id => id + selectedCardsIndex.length));
        }
      }
    }

    return {
      fromId: content.toId,
      selectedCards: selectedCards.length > 0 ? selectedCards : undefined,
      selectedCardsIndex: selectedCardsIndex.length > 0 ? selectedCardsIndex : undefined,
    };
  }
}
