# The Zorgo Logging System

Our systems are always going to have bugs. We need to be the first to know if they exist, whats happening, and how to solve them. We had a primitive logging / health polling system that didn't have the sustainable code practices to be used in the long term, but with the `zorgo_dev_portal`, we are redoing a complete redesign of the system to match its elevated new home.

## Overview

- Events table now logs important events (interactions deprecated)

- Health table is a one-to-one link between devices and health where the transitions of health are events (device_health deprecated)

- The Portal presents a hierarchial view of issues starting from an overview of whats healthy, with a global filtering system that allows you to filter by franchise, location, time, etc. This filter changes the overview page, persists into zooming in (clicking the `unhealthy` devices button after selecting a franchise), and is efficiently used in managing your data

- `request_id`s are a new addition that let you track the entire lifecycle of an API request, letting you track a certain bug to its root, making debugging easy.

## Infrastructure

- The `main_service`'s metrics system is used to grab the data powering the portal.

- Devices report their health regularly by running a centrally defined function that returns the proper structure and push it to one of our backend endpoints where it is upserted. If the health status changes, this endpoint inserts a proper new event that marks the transition.

- Events are reported through a central