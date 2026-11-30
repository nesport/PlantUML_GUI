(function (global) {
  'use strict';

  const list = [
    {
      id: 'class', label: 'Class', group: 'visual',
      code: `@startuml
class User {
  +id
  +name
}
class Order
User "1" --> "many" Order : places
@enduml`
    },
    {
      id: 'usecase', label: 'Use Case', group: 'visual',
      code: `@startuml
left to right direction
actor Customer
usecase "Place order" as UC1
Customer --> UC1
@enduml`
    },
    {
      id: 'object', label: 'Object', group: 'visual',
      code: `@startuml
object user1
object order1
user1 --> order1
@enduml`
    },
    {
      id: 'component', label: 'Component', group: 'visual',
      code: `@startuml
component "Web" as Web
component "API" as API
database "DB" as DB
Web --> API
API --> DB
@enduml`
    },
    {
      id: 'deployment', label: 'Deployment', group: 'visual',
      code: `@startuml
node "Web Server" as Web
node "DB Server" as DBS
Web --> DBS : SQL
@enduml`
    },
    {
      id: 'er', label: 'ER', group: 'visual',
      code: `@startuml
entity "Customer" as Customer {
  * id : int
  --
  name : string
}
entity "Order" as Order
Customer ||--o{ Order : places
@enduml`
    },
    {
      id: 'sequence', label: 'Sequence', group: 'code',
      code: `@startuml
actor User
participant "Web App" as Web
database "DB" as DB
User -> Web : request
Web -> DB : query
DB --> Web : result
Web --> User : response
@enduml`
    },
    {
      id: 'mindmap', label: 'MindMap', group: 'code',
      code: `@startmindmap
* Root
** Child 1
** Child 2
*** Grandchild
@endmindmap`
    },
    {
      id: 'c4', label: 'C4', group: 'code',
      code: `@startuml
!include <C4/C4_Container>
Person(user, "User")
System(sys, "System")
Rel(user, sys, "Uses")
@enduml`
    }
  ];

  const byId = new Map();
  list.forEach(function (t) { byId.set(t.id, t); });

  global.PumlTemplates = {
    list: list,
    get: function (id) { return byId.get(id) || null; }
  };
})(window);
