---
name: iterate-design
description: Visual design loop for realizing an accurate UI vision from a user. Use whenever the user asks for help designing a new UI component.

---

# Main idea

People usually know how what they want to make looks and feels but do not know how to articulate it. By providing temporary HTML mockup options of a feature before making it, the user can confidently communicate how they want their design before you implement it.

# The feedback loop

0. Determine whether you have enough information to understand the ballpark of what the user wants. If not, ask a few easy-to-answer questions so that you can give a better first round.

1. Generate a lightweight HTML design in your hidden directory of what you imagine the user wanted. Note: *If their requested component exists in a specific context, you should include a low-detail version of it in the HTML so that the user can better judge what they think of your UI element suggested design.*

2. After providing the visual, ask the user a few easy-to-answer questions on what they liked so you can iterate on the design / determine if you've reached an agreement.
    a. If there are nonessential details you excluded from the mockup but intend to implement in the design, let them know. 
    b. For each question, the user should be able to agree with a simple confirmation.
    c. For each question, make disagreeing more of a "what would you like instead?" question. You should provide what a few alternative paths are so that the user can simply answer with one of them. For example, if you ask the user "Do you like the use of a full screen modal for this?" you should add "(alternatives are a popover style modal, a dialog in the corner,  ... )" so they can easily pick.

3. If you're not 95% + certain that you know exactly what the user wants, repeat steps 1 and 2 with your updated information. It's perfectly fine to go through several iterations. Unless the user wants a drastic change, opt to reuse the html code from your first draft so that you can iterate quickly.

4. Once done, **ALWAYS** delete the code artifacts you create.