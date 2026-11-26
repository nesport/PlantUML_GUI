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
      id: 'state', label: 'State', group: 'code',
      code: `@startuml
[*] --> Idle
Idle --> Running : start
Running --> Idle : stop
Running --> [*]
@enduml`
    },
    {
      id: 'er', label: 'ER (crow\'s foot)', group: 'visual',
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
      id: 'activity', label: 'Activity', group: 'code',
      code: `@startuml
start
:Receive request;
if (Valid?) then (yes)
  :Process;
else (no)
  :Reject;
endif
stop
@enduml`
    },
    {
      id: 'timing', label: 'Timing', group: 'code',
      code: `@startuml
robust "Web" as Web
concise "User" as User
@0
Web is Idle
User is Idle
@100
Web is Processing
@300
Web is Idle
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
      id: 'wbs', label: 'WBS', group: 'code',
      code: `@startwbs
* Project
** Phase 1
*** Task
@endwbs`
    },
    {
      id: 'json', label: 'JSON', group: 'code',
      code: `@startjson
{
  "name": "demo",
  "items": [1, 2, 3]
}
@endjson`
    },
    {
      id: 'yaml', label: 'YAML', group: 'code',
      code: `@startyaml
name: demo
items:
  - 1
  - 2
@endyaml`
    },
    {
      id: 'salt', label: 'Salt / UI', group: 'code',
      code: `@startsalt
{
  Login | "user"
  Password | "****"
  [Cancel] | [ OK ]
}
@endsalt`
    },
    {
      id: 'gantt', label: 'Gantt', group: 'code',
      code: `@startgantt
Project starts 2025-01-01
[Design] lasts 10 days
[Develop] lasts 20 days
[Develop] starts at [Design]'s end
@endgantt`
    },
    {
      id: 'ditaa', label: 'Ditaa', group: 'code',
      code: `@startditaa
+--------+   +-------+
|  App   |-->|  DB   |
+--------+   +-------+
@endditaa`
    },
    {
      id: 'nwdiag', label: 'Network (nwdiag)', group: 'code',
      code: `@startnwdiag
network dmz {
  address = "10.0.0.0/24"
  web01 [address = ".10"]
}
@endnwdiag`
    },
    {
      id: 'c4', label: 'C4', group: 'code',
      code: `@startuml
!include <C4/C4_Container>
Person(user, "User")
System(sys, "System")
Rel(user, sys, "Uses")
@enduml`
    },
    {
      id: 'archimate', label: 'ArchiMate', group: 'code',
      code: `@startuml
archimate #Business "Customer" as Customer
archimate #Application "App" as App
Customer --> App
@enduml`
    },
    {
      id: 'bpm', label: 'BPM', group: 'code',
      code: `@startbpm
:Receive;
:Approve;
:End;
@endbpm`
    },
    {
      id: 'chen', label: 'Chen ER', group: 'code',
      code: `@startchen
entity Customer {
  id
}
entity Order {
  id
}
relationship Places {
}
Customer -0- Places
Order -N- Places
@endchen`
    },
    {
      id: 'regex', label: 'Regex', group: 'code',
      code: `@startregex
^[a-z]+$
@endregex`
    },
    {
      id: 'ebnf', label: 'EBNF', group: 'code',
      code: `@startebnf
rule = "a" ;
@endebnf`
    },
    {
      id: 'files', label: 'Files & Folders', group: 'code',
      code: `@startfiles
/root
  file.txt
@endfiles`
    },
    {
      id: 'math', label: 'Math', group: 'code',
      code: `@startmath
x^2
@endmath`
    },
    {
      id: 'chart', label: 'Chart', group: 'code',
      code: `@startchart
h-axis [Q1, Q2, Q3, Q4]
bar "Sales" [10, 20, 30, 40]
@endchart`
    },
    {
      id: 'git', label: 'Git log', group: 'code',
      code: `@startgit
* 1a2b3c4 (HEAD -> main) Initial commit
* 5d6e7f8 Add feature
@endgit`
    }
  ];

  const byId = new Map();
  list.forEach(function (t) { byId.set(t.id, t); });

  global.PumlTemplates = {
    list: list,
    get: function (id) { return byId.get(id) || null; }
  };
})(window);
